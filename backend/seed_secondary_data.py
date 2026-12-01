from django.db import transaction
from messaging.models import Profile, SchoolClass, Student, TeacherClass, Attendance

students_data = {
    "Secondary 1 - Class A": [
        ("David Mugisha", "PC-2026-001"),
        ("Grace Uwase", "PC-2026-002"),
        ("Eric Niyonzima", "PC-2026-003"),
        ("Alice Mukamana", "PC-2026-004"),
        ("Samuel Habimana", "PC-2026-005"),
    ],
    "Secondary 2 - Class A": [
        ("Patrick Nkurunziza", "PC-2026-006"),
        ("Diane Ingabire", "PC-2026-007"),
        ("Kevin Tuyisenge", "PC-2026-008"),
        ("Claudine Uwamahoro", "PC-2026-009"),
        ("Brian Nsengimana", "PC-2026-010"),
    ],
    "Secondary 3 - Class A": [
        ("Emmanuel Ishimwe", "PC-2026-011"),
        ("Sarah Nyirahabimana", "PC-2026-012"),
        ("Daniel Mugenzi", "PC-2026-013"),
        ("Beatrice Mukeshimana", "PC-2026-014"),
        ("Joseph Ndayisenga", "PC-2026-015"),
    ],
    "Secondary 4 - Class A": [
        ("Christian Nshimiyimana", "PC-2026-016"),
        ("Esther Uwitonze", "PC-2026-017"),
        ("Alexis Manzi", "PC-2026-018"),
        ("Olive Nyiransabimana", "PC-2026-019"),
        ("Fabrice Hakizimana", "PC-2026-020"),
    ],
    "Secondary 5 - Class A": [
        ("Jean Claude Mugabo", "PC-2026-021"),
        ("Grace Nyinawumuntu", "PC-2026-022"),
        ("Robert Bizimana", "PC-2026-023"),
        ("Ange Umutesi", "PC-2026-024"),
        ("Michael Rukundo", "PC-2026-025"),
    ],
}

with transaction.atomic():

    teacher = Profile.objects.get(
        id=2,
        role="teacher"
    )

    for class_name, student_list in students_data.items():

        school_class, created = SchoolClass.objects.get_or_create(
            name=class_name,
            academic_year="2026-2027"
        )

        TeacherClass.objects.get_or_create(
            teacher=teacher,
            school_class=school_class
        )

        for full_name, admission_number in student_list:

            student, created = Student.objects.get_or_create(
                admission_number=admission_number,
                defaults={
                    "full_name": full_name,
                    "school_class": school_class
                }
            )

            if student.school_class_id != school_class.id:
                student.school_class = school_class
                student.save(update_fields=["school_class"])

print("\nDATABASE UPDATE COMPLETED!")

print("\n--- CLASSES AND STUDENTS ---")

for school_class in SchoolClass.objects.filter(
    name__startswith="Secondary"
).order_by("name"):

    print(
        school_class.name,
        "-",
        school_class.students.count(),
        "students"
    )

print("\nTotal classes:",
      SchoolClass.objects.filter(name__startswith="Secondary").count())

print("Total students:",
      Student.objects.filter(
          school_class__name__startswith="Secondary"
      ).count())

print("Teacher assignments:",
      TeacherClass.objects.filter(teacher=teacher).count())

print("Attendance records preserved:",
      Attendance.objects.count())
