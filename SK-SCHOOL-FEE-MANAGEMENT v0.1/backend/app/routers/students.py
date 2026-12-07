from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_
from ..database import get_db
from ..models import Student, StudentFeeAssignment, FeeStructure, AuditLog, User
from ..schemas import StudentIn, StudentOut
from ..security import require_admin, get_current_user, ensure_student_scope

router = APIRouter(prefix="/api/students", tags=["Students"])

@router.get("", response_model=list[StudentOut])
def list_students(q: str = "", class_name: str = "", section: str = "", academic_year: str = "", include_archived: bool = False, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    query = db.query(Student)
    if not (include_archived and user.role == "admin"):
        query = query.filter(Student.is_active.is_(True))
    if user.role == "teacher":
        query = query.filter(Student.class_name == user.class_name, Student.section == user.section)
    if q:
        query = query.filter(or_(Student.name.ilike(f"%{q}%"), Student.admission_number.ilike(f"%{q}%")))
    if class_name: query = query.filter(Student.class_name == class_name)
    if section: query = query.filter(Student.section == section)
    if academic_year: query = query.filter(Student.academic_year == academic_year)
    return query.order_by(Student.admission_number).all()

@router.post("", response_model=StudentOut, status_code=201)
def create_student(data: StudentIn, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    if db.query(Student).filter(Student.admission_number == data.admission_number).first():
        raise HTTPException(409, "Admission number already exists")
    student = Student(**data.model_dump())
    db.add(student); db.flush()
    current = db.query(FeeStructure).filter_by(class_name=student.class_name, academic_year=student.academic_year, is_current=True).first()
    if current:
        assignment = StudentFeeAssignment(student_id=student.id, fee_structure_id=current.id)
        db.add(assignment); db.flush(); student.fee_assignment_id = assignment.id
    db.add(AuditLog(actor_user_id=admin.id, action="student.create", entity_type="student", entity_id=str(student.id), details=f"Admission {student.admission_number}"))
    db.commit(); db.refresh(student)
    return student

@router.get("/{search_value}", response_model=StudentOut)
def get_student(search_value: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    student = db.query(Student).filter(
        Student.admission_number == search_value
    ).first()

    if not student and search_value.isdigit():
        student = db.get(Student, int(search_value))

    if not student or not student.is_active:
        raise HTTPException(404, "Student not found")

    ensure_student_scope(student, user)
    return student

@router.put("/{admission_number}", response_model=StudentOut)
def update_student(admission_number: str, data: StudentIn, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    student = db.query(Student).filter(
        Student.admission_number == admission_number
    ).first()

    if not student or not student.is_active:
        raise HTTPException(404, "Student not found")

    duplicate = db.query(Student).filter(
        Student.admission_number == data.admission_number,
        Student.id != student.id
    ).first()

    if duplicate:
        raise HTTPException(409, "Admission number already exists")

    old_group = (student.class_name, student.academic_year)

    for key, value in data.model_dump().items():
        setattr(student, key, value)

    if old_group != (student.class_name, student.academic_year):
        current = db.query(FeeStructure).filter_by(
            class_name=student.class_name,
            academic_year=student.academic_year,
            is_current=True
        ).first()

        if current:
            assignment = StudentFeeAssignment(
                student_id=student.id,
                fee_structure_id=current.id
            )
            db.add(assignment)
            db.flush()
            student.fee_assignment_id = assignment.id
        else:
            student.fee_assignment_id = None

    db.add(AuditLog(
        actor_user_id=admin.id,
        action="student.update",
        entity_type="student",
        entity_id=str(student.id),
        details="Student record updated"
    ))

    db.commit()
    db.refresh(student)

    return student

from datetime import datetime

@router.delete("/{admission_number}", status_code=204)
def archive_student(
    admission_number: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    student = db.query(Student).filter(
        Student.admission_number == admission_number
    ).first()

    if not student or not student.is_active:
        raise HTTPException(404, "Student not found")

    student.is_active = False
    student.archived_at = datetime.utcnow()

    db.add(AuditLog(
        actor_user_id=admin.id,
        action="student.archive",
        entity_type="student",
        entity_id=str(student.id),
        details="Archived; scheduled for permanent deletion after 5 days"
    ))

    db.commit()
