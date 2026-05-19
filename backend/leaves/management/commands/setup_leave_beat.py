"""Register the periodic escalation scan in django-celery-beat."""
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Register the periodic leave-escalation scan task."

    def add_arguments(self, parser):
        parser.add_argument(
            "--every", type=int, default=15,
            help="Scan interval in minutes (default 15).",
        )

    def handle(self, *args, **options):
        try:
            from django_celery_beat.models import IntervalSchedule, PeriodicTask
        except ImportError as exc:
            raise SystemExit(
                "django-celery-beat is not installed. Add it to "
                "requirements.txt and `pip install django-celery-beat`."
            ) from exc

        every = options["every"]
        schedule, _ = IntervalSchedule.objects.get_or_create(
            every=every, period=IntervalSchedule.MINUTES,
        )
        PeriodicTask.objects.update_or_create(
            name="leave-escalation-scan",
            defaults={
                "interval": schedule,
                "task": "leaves.scan_stuck_applications",
                "enabled": True,
            },
        )
        self.stdout.write(
            self.style.SUCCESS(f"Escalation scan scheduled every {every} min.")
        )
