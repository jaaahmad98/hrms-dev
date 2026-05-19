# Generated migration to rename Position.name to Position.position_name

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("HRMS_App", "0042_leave_balance_carry_forward_days_and_more"),
    ]

    operations = [
        migrations.RenameField(
            model_name="position",
            old_name="name",
            new_name="position_name",
        ),
    ]


