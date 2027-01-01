from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database.session import get_db, utc_now
from app.database.seed import ensure_rbac_configuration
from app.models.audit import AuditLog
from app.models.auth import Role, User, UserSession
from app.models.examination import (
    ExamExaminerAssignment,
    Examination,
    ExaminationResult,
    StudentExaminationAssignment,
    StudentExaminationAttempt,
)
from app.models.interview import InterviewEvaluation, InterviewRound, InterviewSchedule, Interviewer
from app.models.recruitment import (
    CampusDrive,
    College,
    Student,
    StudentDriveRegistration,
    StudentProfileChangeRequest,
)
from app.models.security import CandidateExamRestriction, ExaminationActivityLog
from app.schemas.common import EmployeeCreate, EmployeeToggle, EmployeeUpdate, EmployeeResetPassword
from app.security.dependencies import get_assigned_exam_ids, require_roles
from app.security.password import hash_password
from app.services.audit_service import record_audit_log

router = APIRouter(prefix="/api/admin", tags=["Analytics, Employees & Audit Logs"])


def _dashboard_percentage(value: Decimal) -> float:
    return max(0.0, float(value))


@router.get("/analytics/dashboard")
def analytics_dashboard(
    drive_id: Optional[int] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("SUPER_ADMIN", "HR_ADMIN", "EXAMINER")),
):
    role_name = current_user.role.name if current_user.role else None
    assigned_exam_ids = get_assigned_exam_ids(db, current_user) if role_name == "EXAMINER" else None

    branch_rows = (
        db.query(
            Student.branch,
            func.count(Student.id),
            func.sum(Student.cgpa),
            func.count(Student.cgpa),
        )
        .group_by(Student.branch)
        .all()
    )
    total_students = sum(int(cnt or 0) for _, cnt, _, _ in branch_rows)
    total_colleges = db.query(func.count(College.id)).filter(College.is_active == True).scalar() or 0
    drive_rows = db.query(CampusDrive).all()
    active_drives = sum(1 for d in drive_rows if d.is_active)

    submitted_statuses = {
        "SUBMITTED",
        "AUTO_SUBMITTED",
        "UNDER_REVIEW",
        "DISQUALIFIED",
        "EXPIRED",
    }
    assignment_stats_q = db.query(
        StudentExaminationAssignment.exam_id,
        StudentExaminationAssignment.status,
        func.count(StudentExaminationAssignment.id),
    )
    ongoing_stats_q = db.query(
        StudentExaminationAttempt.exam_id,
        func.count(StudentExaminationAttempt.id),
    ).filter(StudentExaminationAttempt.status == "IN_PROGRESS")
    if assigned_exam_ids is not None:
        if assigned_exam_ids:
            assignment_stats_q = assignment_stats_q.filter(
                StudentExaminationAssignment.exam_id.in_(assigned_exam_ids)
            )
            ongoing_stats_q = ongoing_stats_q.filter(
                StudentExaminationAttempt.exam_id.in_(assigned_exam_ids)
            )
        else:
            assignment_stats_q = assignment_stats_q.filter(False)
            ongoing_stats_q = ongoing_stats_q.filter(False)

    assignment_stats = assignment_stats_q.group_by(
        StudentExaminationAssignment.exam_id,
        StudentExaminationAssignment.status,
    ).all()
    exam_assigned_counts: dict[int, int] = {}
    exam_submitted_counts: dict[int, int] = {}
    submitted_exams = 0
    pending_exams = 0
    for ex_id, status_val, cnt in assignment_stats:
        cnt_int = int(cnt or 0)
        exam_assigned_counts[ex_id] = exam_assigned_counts.get(ex_id, 0) + cnt_int
        if status_val in submitted_statuses:
            submitted_exams += cnt_int
            exam_submitted_counts[ex_id] = exam_submitted_counts.get(ex_id, 0) + cnt_int
        elif status_val == "ASSIGNED":
            pending_exams += cnt_int

    ongoing_by_exam = {
        ex_id: int(cnt or 0)
        for ex_id, cnt in ongoing_stats_q.group_by(StudentExaminationAttempt.exam_id).all()
    }
    ongoing_exams = sum(ongoing_by_exam.values())

    now_utc = utc_now()
    exams_scope_q = db.query(Examination)
    if assigned_exam_ids is not None:
        exams_scope_q = (
            exams_scope_q.filter(Examination.id.in_(assigned_exam_ids))
            if assigned_exam_ids
            else exams_scope_q.filter(False)
        )
    scoped_exams = exams_scope_q.order_by(Examination.created_at.desc()).all()
    total_exams = len(scoped_exams)
    published_examinations = sum(1 for e in scoped_exams if e.is_published)
    upcoming_examinations = sum(
        1 for e in scoped_exams if e.is_published and e.end_window and e.end_window >= now_utc
    )

    res_q = (
        db.query(ExaminationResult, StudentExaminationAttempt, Student, College, Examination, CampusDrive)
        .join(StudentExaminationAttempt, ExaminationResult.attempt_id == StudentExaminationAttempt.id)
        .join(Student, StudentExaminationAttempt.student_id == Student.id)
        .join(College, Student.college_id == College.id)
        .join(Examination, StudentExaminationAttempt.exam_id == Examination.id)
        .join(CampusDrive, Examination.drive_id == CampusDrive.id)
    )
    if assigned_exam_ids is not None:
        res_q = res_q.filter(Examination.id.in_(assigned_exam_ids)) if assigned_exam_ids else res_q.filter(False)
    if drive_id:
        res_q = res_q.filter(CampusDrive.id == drive_id)
    if start_date:
        res_q = res_q.filter(ExaminationResult.evaluated_at >= start_date)
    if end_date:
        res_q = res_q.filter(ExaminationResult.evaluated_at <= f"{end_date} 23:59:59")

    eval_rows = res_q.all()
    passed_students = sum(1 for r, *_ in eval_rows if r.pass_fail_status == "PASS")
    failed_students = sum(1 for r, *_ in eval_rows if r.pass_fail_status == "FAIL")
    percentages = [_dashboard_percentage(r.percentage) for r, *_ in eval_rows]
    avg_percentage = round(
        sum(percentages) / len(percentages), 2
    ) if percentages else 0.0

    trend_end = date.fromisoformat(end_date) if end_date else utc_now().date()
    trend_start = (
        date.fromisoformat(start_date)
        if start_date
        else trend_end - timedelta(days=29)
    )
    trend_days = [
        trend_start + timedelta(days=offset)
        for offset in range(max(0, (trend_end - trend_start).days + 1))
    ]
    trend_counts = {
        day: {"registered": 0, "exam_assignments": 0}
        for day in trend_days
    }
    trend_start_at = datetime.combine(trend_start, datetime.min.time())
    trend_end_at = datetime.combine(trend_end + timedelta(days=1), datetime.min.time())

    registrations_query = db.query(StudentDriveRegistration.registered_at).filter(
        StudentDriveRegistration.registered_at >= trend_start_at,
        StudentDriveRegistration.registered_at < trend_end_at,
    )
    assignments_query = (
        db.query(StudentExaminationAssignment.assigned_at)
        .join(Examination, StudentExaminationAssignment.exam_id == Examination.id)
        .filter(
            StudentExaminationAssignment.assigned_at >= trend_start_at,
            StudentExaminationAssignment.assigned_at < trend_end_at,
        )
    )
    if drive_id:
        registrations_query = registrations_query.filter(
            StudentDriveRegistration.drive_id == drive_id
        )
        assignments_query = assignments_query.filter(Examination.drive_id == drive_id)

    for (registered_at,) in registrations_query.all():
        day = registered_at.date()
        if day in trend_counts:
            trend_counts[day]["registered"] += 1

    for (assigned_at,) in assignments_query.all():
        day = assigned_at.date()
        if day in trend_counts:
            trend_counts[day]["exam_assignments"] += 1

    recruitment_trend = [
        {
            "date": day.isoformat(),
            "registrations": counts["registered"],
            "exam_assignments": counts["exam_assignments"],
        }
        for day, counts in trend_counts.items()
    ]

    shortlisted = db.query(InterviewSchedule).count()
    selected = db.query(InterviewEvaluation).filter(InterviewEvaluation.decision == "SELECTED").count()

    # Action center & operational alerts
    if role_name in ("SUPER_ADMIN", "HR_ADMIN"):
        pending_student_approvals = (
            db.query(User).filter(User.account_status == "PENDING_APPROVAL").count()
        )
        pending_profile_requests = (
            db.query(StudentProfileChangeRequest)
            .filter(StudentProfileChangeRequest.status == "PENDING")
            .count()
        )
    else:
        pending_student_approvals = 0
        pending_profile_requests = 0

    restrictions_q = db.query(CandidateExamRestriction).filter(
        CandidateExamRestriction.is_active == True
    )
    if assigned_exam_ids is not None:
        restrictions_q = (
            restrictions_q.filter(CandidateExamRestriction.exam_id.in_(assigned_exam_ids))
            if assigned_exam_ids
            else restrictions_q.filter(False)
        )
    active_restrictions = restrictions_q.count()

    violations_q = db.query(ExaminationActivityLog).filter(
        ExaminationActivityLog.admin_review_status == "PENDING",
        ExaminationActivityLog.severity.in_(["WARNING", "HIGH", "CRITICAL"]),
    )
    if assigned_exam_ids is not None:
        violations_q = (
            violations_q.join(
                StudentExaminationAttempt,
                ExaminationActivityLog.attempt_id == StudentExaminationAttempt.id,
            ).filter(StudentExaminationAttempt.exam_id.in_(assigned_exam_ids))
            if assigned_exam_ids
            else violations_q.filter(False)
        )
    flagged_violations = violations_q.count()

    # Chart 1: College-wise average percentage
    col_stats = {}
    for res, _, _, col, _, _ in eval_rows:
        col_stats.setdefault(col.code, []).append(_dashboard_percentage(res.percentage))
    college_performance = [
        {"college": code, "avg_percentage": round(sum(vals) / len(vals), 2)}
        for code, vals in col_stats.items()
    ]

    # Chart 2: Pass/Fail distribution
    pass_fail_distribution = [
        {"status": "PASS", "count": passed_students},
        {"status": "FAIL", "count": failed_students},
    ]

    # Chart 3: Drive-wise participation & avg marks
    drive_reg_counts = dict(
        db.query(
            StudentDriveRegistration.drive_id,
            func.count(StudentDriveRegistration.id),
        )
        .group_by(StudentDriveRegistration.drive_id)
        .all()
    )
    marks_by_drive: dict[int, list[float]] = {}
    for r, _, _, _, _, d in eval_rows:
        marks_by_drive.setdefault(d.id, []).append(float(r.obtained_marks))
    drive_participation = [
        {
            "drive": drv.drive_code,
            "title": drv.title,
            "students": int(drive_reg_counts.get(drv.id, 0)),
            "avg_marks": round(sum(marks_by_drive[drv.id]) / len(marks_by_drive[drv.id]), 2)
            if marks_by_drive.get(drv.id)
            else 0,
        }
        for drv in drive_rows
    ]

    # Chart 4: Interview decisions
    dec_counts = (
        db.query(InterviewEvaluation.decision, func.count(InterviewEvaluation.id))
        .filter(InterviewEvaluation.decision != "PENDING")
        .group_by(InterviewEvaluation.decision)
        .all()
    )
    interview_selection = [{"decision": dec, "count": cnt} for dec, cnt in dec_counts]

    # Chart 5: Hiring funnel
    total_assigned = pending_exams + ongoing_exams + submitted_exams
    hiring_funnel = [
        {"stage": "Registered", "count": total_students},
        {"stage": "Assigned", "count": total_assigned},
        {"stage": "Submitted", "count": submitted_exams},
        {"stage": "Passed", "count": passed_students},
        {"stage": "Shortlisted", "count": shortlisted},
        {"stage": "Selected", "count": selected},
    ]

    # Chart 6: Score distribution histogram
    score_buckets = [
        ("0–25%", 0, 25),
        ("26–50%", 25.0001, 50),
        ("51–75%", 50.0001, 75),
        ("76–100%", 75.0001, 1000),
    ]
    score_distribution = [
        {
            "band": label,
            "count": sum(1 for pct in percentages if low <= pct <= high),
        }
        for label, low, high in score_buckets
    ]

    # Chart 7: Branch breakdown (candidates & average CGPA)
    branch_map: dict[str, dict] = {}
    for branch_name, stu_cnt, cgpa_sum, cgpa_cnt in branch_rows:
        key = (branch_name or "Other").strip() or "Other"
        entry = branch_map.setdefault(key, {"students": 0, "cgpa_sum": 0.0, "cgpa_cnt": 0})
        entry["students"] += int(stu_cnt or 0)
        if cgpa_sum is not None and cgpa_cnt:
            entry["cgpa_sum"] += float(cgpa_sum)
            entry["cgpa_cnt"] += int(cgpa_cnt)
    branch_breakdown = sorted(
        [
            {
                "branch": name,
                "students": stats["students"],
                "avg_cgpa": round(stats["cgpa_sum"] / stats["cgpa_cnt"], 2)
                if stats["cgpa_cnt"]
                else 0.0,
            }
            for name, stats in branch_map.items()
        ],
        key=lambda item: item["students"],
        reverse=True,
    )[:6]

    # Feature: Top performers leaderboard
    top_performers = [
        {
            "attempt_id": attempt.id,
            "student_name": stu.full_name,
            "college": col.code,
            "branch": stu.branch,
            "exam_title": ex.title,
            "obtained_marks": float(res.obtained_marks),
            "total_marks": float(res.total_marks),
            "percentage": round(_dashboard_percentage(res.percentage), 2),
            "pass_fail_status": res.pass_fail_status,
        }
        for res, attempt, stu, col, ex, _ in sorted(
            eval_rows,
            key=lambda row: _dashboard_percentage(row[0].percentage),
            reverse=True,
        )[:5]
    ]

    # Feature: Exam health summary
    eval_by_exam: dict[int, list] = {}
    for r, _, _, _, e_obj, _ in eval_rows:
        eval_by_exam.setdefault(e_obj.id, []).append(r)

    exam_health = []
    for ex in scoped_exams[:6]:
        ex_eval = eval_by_exam.get(ex.id, [])
        ex_avg = (
            round(sum(_dashboard_percentage(r.percentage) for r in ex_eval) / len(ex_eval), 1)
            if ex_eval
            else 0.0
        )
        ex_pass = (
            round(sum(1 for r in ex_eval if r.pass_fail_status == "PASS") / len(ex_eval) * 100, 1)
            if ex_eval
            else 0.0
        )
        exam_health.append(
            {
                "exam_id": ex.id,
                "exam_code": ex.exam_code,
                "title": ex.title,
                "status": ex.status,
                "is_published": ex.is_published,
                "duration_minutes": ex.duration_minutes,
                "assigned": exam_assigned_counts.get(ex.id, 0),
                "submitted": exam_submitted_counts.get(ex.id, 0),
                "ongoing": ongoing_by_exam.get(ex.id, 0),
                "avg_percentage": ex_avg,
                "pass_rate": ex_pass,
            }
        )

    return {
        "kpis": {
            "total_students": total_students,
            "total_colleges": total_colleges,
            "active_drives": active_drives,
            "total_examinations": total_exams,
            "published_examinations": published_examinations,
            "upcoming_examinations": upcoming_examinations,
            "ongoing_examinations": ongoing_exams,
            "submitted_examinations": submitted_exams,
            "pending_examinations": pending_exams,
            "passed_students": passed_students,
            "failed_students": failed_students,
            "shortlisted_for_interview": shortlisted,
            "selected_candidates": selected,
            "average_percentage": avg_percentage,
            "pending_student_approvals": pending_student_approvals,
            "pending_profile_requests": pending_profile_requests,
            "active_restrictions": active_restrictions,
            "flagged_violations": flagged_violations,
        },
        "charts": {
            "recruitment_trend": recruitment_trend,
            "college_performance": college_performance,
            "pass_fail_distribution": pass_fail_distribution,
            "drive_participation": drive_participation,
            "interview_selection": interview_selection,
            "hiring_funnel": hiring_funnel,
            "score_distribution": score_distribution,
            "branch_breakdown": branch_breakdown,
            "top_performers": top_performers,
            "exam_health": exam_health,
        },
    }


@router.get("/employees")
def list_employees(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("SUPER_ADMIN")),
):
    rows = (
        db.query(User, Role)
        .join(Role, User.role_id == Role.id)
        .filter(Role.name.in_(["SUPER_ADMIN", "HR_ADMIN", "EXAMINER", "INTERVIEWER"]))
        .order_by(User.created_at.desc())
        .all()
    )
    examiner_ids = [u.id for u, r in rows if r.name == "EXAMINER"]
    assigned_exams_by_user: dict[int, list[dict]] = {}
    if examiner_ids:
        ex_rows = (
            db.query(ExamExaminerAssignment.user_id, Examination)
            .join(Examination, ExamExaminerAssignment.exam_id == Examination.id)
            .filter(ExamExaminerAssignment.user_id.in_(examiner_ids))
            .all()
        )
        for uid, ex in ex_rows:
            assigned_exams_by_user.setdefault(uid, []).append(
                {"exam_id": ex.id, "exam_code": ex.exam_code, "title": ex.title}
            )
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "employee_code": u.employee_code,
            "department": u.department,
            "role": r.name,
            "account_status": u.account_status,
            "is_active": u.is_active,
            "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
            "assigned_exams": assigned_exams_by_user.get(u.id, []),
        }
        for u, r in rows
    ]


@router.post("/employees", status_code=201)
def create_employee(
    payload: EmployeeCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles("SUPER_ADMIN")),
):
    actor_role = actor.role.name if actor.role else None
    if actor_role != "SUPER_ADMIN":
        raise HTTPException(status_code=403, detail="Only Super Admin can create Admin or Staff accounts")
    if db.query(User).filter(User.email == payload.email.lower().strip()).first():
        raise HTTPException(status_code=400, detail="Email already exists")
    ensure_rbac_configuration(db)
    role = db.query(Role).filter(Role.name == payload.role).first()
    if not role or role.name == "STUDENT":
        raise HTTPException(status_code=400, detail="Invalid admin/staff role")

    is_active = payload.account_status == "ACTIVE"
    user = User(
        role_id=role.id,
        full_name=payload.full_name,
        email=payload.email.lower().strip(),
        mobile=payload.mobile,
        password_hash=hash_password(payload.password),
        employee_code=payload.employee_code,
        department=payload.department,
        account_status=payload.account_status,
        created_by=actor.id,
        is_active=is_active,
    )
    db.add(user)
    db.flush()

    if role.name == "INTERVIEWER":
        db.add(
            Interviewer(
                user_id=user.id,
                designation=payload.designation or "Interviewer",
                expertise_areas=payload.expertise_areas,
            )
        )
    if role.name == "EXAMINER":
        for exam_id in payload.assigned_exam_ids:
            db.add(
                ExamExaminerAssignment(
                    exam_id=exam_id,
                    user_id=user.id,
                    assigned_by=actor.id,
                )
            )

    record_audit_log(db, user_id=actor.id, action="CREATE_EMPLOYEE", entity_type="User", entity_id=str(user.id))
    db.commit()
    return {"id": user.id, "role": role.name, "account_status": user.account_status}


@router.put("/employees/{user_id}")
def toggle_employee(
    user_id: int,
    payload: EmployeeToggle,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles("SUPER_ADMIN")),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Employee not found")
    user.is_active = payload.is_active
    user.account_status = "ACTIVE" if payload.is_active else "INACTIVE"
    if not payload.is_active:
        db.query(UserSession).filter(
            UserSession.user_id == user.id, UserSession.is_active == True
        ).update({"is_active": False, "revoked_at": utc_now()})
    record_audit_log(db, user_id=actor.id, action="TOGGLE_EMPLOYEE", entity_type="User", entity_id=str(user.id), new_values={"is_active": payload.is_active})
    db.commit()
    return {"message": "Employee updated"}


@router.get("/audit-logs")
def list_audit_logs(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("SUPER_ADMIN", "HR_ADMIN")),
):
    rows = (
        db.query(AuditLog, User)
        .outerjoin(User, AuditLog.user_id == User.id)
        .order_by(AuditLog.created_at.desc())
        .limit(150)
        .all()
    )
    return [
        {
            "id": log.id,
            "actor_email": u.email if u else None,
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "ip_address": log.ip_address,
            "created_at": log.created_at.isoformat(),
        }
        for log, u in rows
    ]


# --- New Feature: Get full employee detail (last login + exam scope) ---
@router.get("/employees/{user_id}")
def get_employee(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("SUPER_ADMIN")),
):
    row = (
        db.query(User, Role)
        .join(Role, User.role_id == Role.id)
        .filter(User.id == user_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Employee not found")
    u, r = row
    assigned_exams = []
    if r.name == "EXAMINER":
        from app.models.examination import Examination
        rows = (
            db.query(ExamExaminerAssignment, Examination)
            .join(Examination, ExamExaminerAssignment.exam_id == Examination.id)
            .filter(ExamExaminerAssignment.user_id == user_id)
            .all()
        )
        assigned_exams = [
            {"exam_id": ex.id, "exam_code": ex.exam_code, "title": ex.title}
            for _, ex in rows
        ]
    return {
        "id": u.id,
        "full_name": u.full_name,
        "email": u.email,
        "mobile": u.mobile,
        "employee_code": u.employee_code,
        "department": u.department,
        "role": r.name,
        "account_status": u.account_status,
        "is_active": u.is_active,
        "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
        "assigned_exams": assigned_exams,
    }


# --- New Feature: Edit employee details ---
@router.patch("/employees/{user_id}")
def update_employee(
    user_id: int,
    payload: EmployeeUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles("SUPER_ADMIN")),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Employee not found")
    data = payload.model_dump(exclude_unset=True)
    account_status = data.pop("account_status", None)
    for k, v in data.items():
        setattr(user, k, v)
    if account_status is not None:
        user.account_status = account_status
        user.is_active = account_status == "ACTIVE"
        if not user.is_active:
            db.query(UserSession).filter(
                UserSession.user_id == user.id, UserSession.is_active == True
            ).update({"is_active": False, "revoked_at": utc_now()})
    # Update interviewer designation/expertise if applicable
    interviewer = db.query(Interviewer).filter(Interviewer.user_id == user_id).first()
    if interviewer:
        if "designation" in data:
            interviewer.designation = data["designation"]
        if "expertise_areas" in data:
            interviewer.expertise_areas = data["expertise_areas"]
    record_audit_log(db, user_id=actor.id, action="UPDATE_EMPLOYEE", entity_type="User", entity_id=str(user.id))
    db.commit()
    return {"message": "Employee updated"}


# --- New Feature: Reset employee password ---
@router.post("/employees/{user_id}/reset-password")
def reset_employee_password(
    user_id: int,
    payload: EmployeeResetPassword,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles("SUPER_ADMIN")),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Employee not found")
    user.password_hash = hash_password(payload.new_password)
    # Revoke all active sessions
    db.query(UserSession).filter(
        UserSession.user_id == user.id, UserSession.is_active == True
    ).update({"is_active": False, "revoked_at": utc_now()})
    record_audit_log(db, user_id=actor.id, action="RESET_PASSWORD", entity_type="User", entity_id=str(user.id))
    db.commit()
    return {"message": "Password reset successfully"}


# --- New Feature: Drive stats (registered count + colleges) ---
@router.get("/drives/{drive_id}/stats")
def drive_stats(
    drive_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("SUPER_ADMIN", "HR_ADMIN")),
):
    from app.models.recruitment import DriveCollege, College, StudentDriveRegistration
    registered_count = db.query(StudentDriveRegistration).filter(
        StudentDriveRegistration.drive_id == drive_id
    ).count()
    college_rows = (
        db.query(College)
        .join(DriveCollege, DriveCollege.college_id == College.id)
        .filter(DriveCollege.drive_id == drive_id)
        .all()
    )
    return {
        "registered_count": registered_count,
        "colleges": [{"id": c.id, "name": c.name, "code": c.code} for c in college_rows],
    }


# --- New Feature: Exam assigned students with attempt status ---
@router.get("/exams/{exam_id}/assigned-students")
def exam_assigned_students(
    exam_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("SUPER_ADMIN", "HR_ADMIN", "EXAMINER")),
):
    from app.models.examination import (
        StudentExaminationAssignment,
        StudentExaminationAttempt,
        ExaminationResult,
    )
    from app.models.recruitment import Student
    rows = (
        db.query(StudentExaminationAssignment, Student)
        .join(Student, StudentExaminationAssignment.student_id == Student.id)
        .filter(StudentExaminationAssignment.exam_id == exam_id)
        .order_by(StudentExaminationAssignment.assigned_at.desc())
        .all()
    )
    if not rows:
        return []
    student_ids = [student.id for _, student in rows]
    latest_attempt_by_student: dict[int, StudentExaminationAttempt] = {}
    for att in (
        db.query(StudentExaminationAttempt)
        .filter(
            StudentExaminationAttempt.exam_id == exam_id,
            StudentExaminationAttempt.student_id.in_(student_ids),
        )
        .order_by(StudentExaminationAttempt.started_at.desc())
        .all()
    ):
        if att.student_id not in latest_attempt_by_student:
            latest_attempt_by_student[att.student_id] = att

    attempt_ids = [att.id for att in latest_attempt_by_student.values()]
    results_by_attempt = (
        {
            er.attempt_id: er
            for er in db.query(ExaminationResult)
            .filter(ExaminationResult.attempt_id.in_(attempt_ids))
            .all()
        }
        if attempt_ids
        else {}
    )

    result = []
    for assignment, student in rows:
        attempt = latest_attempt_by_student.get(student.id)
        exam_result = None
        if attempt:
            er = results_by_attempt.get(attempt.id)
            if er:
                exam_result = {
                    "obtained_marks": float(er.obtained_marks),
                    "total_marks": float(er.total_marks),
                    "percentage": float(er.percentage),
                    "pass_fail_status": er.pass_fail_status,
                }
        result.append({
            "student_id": student.id,
            "student_code": student.student_code,
            "full_name": student.full_name,
            "email": student.email,
            "assignment_status": assignment.status,
            "attempt_status": attempt.status if attempt else None,
            "result": exam_result,
        })
    return result

