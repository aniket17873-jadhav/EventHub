from sqlalchemy import inspect, text
from database import engine

inspector = inspect(engine)

columns = [
    column["name"]
    for column in inspector.get_columns("registrations")
]

if "user_id" not in columns:

    with engine.begin() as connection:
        connection.execute(
            text("""
                ALTER TABLE registrations
                ADD COLUMN user_id INTEGER
                REFERENCES users(id)
            """)
        )

    print("Migration successful: user_id added.")

else:
    print("Migration already completed.")