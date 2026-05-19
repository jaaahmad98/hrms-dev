# Generated migration to add companyFK to Position model

from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("HRMS_App", "0043_rename_position_name_field"),
    ]

    operations = [
        migrations.AddField(
            model_name="position",
            name="companyFK",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="company_positions",
                to="HRMS_App.company",
            ),
        ),
        migrations.AlterUniqueTogether(
            name="position",
            unique_together={("position_name", "companyFK")},
        ),
    ]

