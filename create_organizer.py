from database import SessionLocal
import models
from security import hash_password

db = SessionLocal()

try:
    name = input("Organizer name: ")
    email = input("Organizer email: ")
    password = input("Organizer password: ")

    existing_user = db.query(models.User).filter(
        models.User.email == email
    ).first()

    if existing_user:
        print("User already exists.")
    else:
        organizer = models.User(
            name=name,
            email=email,
            hashed_password=hash_password(password),
            role="organizer"
        )

        db.add(organizer)
        db.commit()

        print("Organizer account created successfully!")

finally:
    db.close()