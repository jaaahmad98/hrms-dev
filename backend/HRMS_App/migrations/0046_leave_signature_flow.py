from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("HRMS_App", "0045_position_flexible_entitlements"),
    ]

    operations = [
        migrations.AddField(
            model_name="leave_request",
            name="signature_status",
            field=models.CharField(
                choices=[
                    ("AWAITING_UPLOAD", "Awaiting Signed Form"),
                    ("UPLOADED", "Uploaded - Pending Review"),
                    ("VERIFIED", "Verified"),
                    ("WAIVED", "Waived"),
                ],
                default="AWAITING_UPLOAD",
                help_text="Tracks whether the physical signed form has been uploaded and verified",
                max_length=32,
            ),
        ),
        migrations.AddField(
            model_name="leave_request",
            name="signature_uploaded_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="leave_request",
            name="signed_form_key",
            field=models.CharField(
                blank=True,
                help_text="S3 object key for the uploaded signed form",
                max_length=255,
                null=True,
            ),
        ),
        migrations.CreateModel(
            name="LeaveSignatureAudit",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "action",
                    models.CharField(
                        choices=[
                            ("REQUEST_SUBMITTED", "Request Submitted"),
                            ("FORM_DOWNLOADED", "Form Downloaded"),
                            ("SIGNED_FORM_UPLOADED", "Signed Form Uploaded"),
                            ("SIGNED_FORM_VERIFIED", "Signed Form Verified"),
                            ("SIGNED_FORM_REJECTED", "Signed Form Rejected"),
                            ("DECISION_RECORDED", "HR Decision Recorded"),
                        ],
                        max_length=40,
                    ),
                ),
                ("description", models.TextField(blank=True, null=True)),
                ("metadata", models.JSONField(blank=True, default=dict)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "actor",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="signature_actions",
                        to="HRMS_App.staff",
                    ),
                ),
                (
                    "leave_request",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="signature_audits",
                        to="HRMS_App.leave_request",
                    ),
                ),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
    ]

