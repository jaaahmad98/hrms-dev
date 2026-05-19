# Generated migration for flexible position leave entitlement system

from django.db import migrations, models
import django.db.models.deletion
import django.utils.timezone


def migrate_position_assignments(apps, schema_editor):
    """
    Migrate existing Profile.position (CharField) to Profile.positionFK (ForeignKey).
    For each Profile with a position string, try to find matching Position and set positionFK.
    """
    Profile = apps.get_model('HRMS_App', 'Profile')
    Position = apps.get_model('HRMS_App', 'Position')
    
    # Get all profiles with a position string
    profiles_with_position = Profile.objects.filter(position__isnull=False).exclude(position='')
    
    migrated_count = 0
    not_found_count = 0
    multiple_matches_count = 0
    
    for profile in profiles_with_position:
        position_name = profile.position
        
        # Try to find matching Position by name and company
        # First, try to match by company (more specific)
        company = profile.departmentFK.companyFK if profile.departmentFK else None
        
        if company:
            positions = Position.objects.filter(
                position_name=position_name,
                companyFK=company
            )
        else:
            # Fallback: try without company filter
            positions = Position.objects.filter(position_name=position_name)
        
        if positions.exists():
            if positions.count() == 1:
                # Single match - use it
                profile.positionFK = positions.first()
                profile.save(update_fields=['positionFK'])
                migrated_count += 1
            else:
                # Multiple matches - use the most recent one (by position_id, assuming higher ID = more recent)
                most_recent = positions.order_by('-position_id').first()
                profile.positionFK = most_recent
                profile.save(update_fields=['positionFK'])
                migrated_count += 1
                multiple_matches_count += 1
        else:
            # No match found - leave positionFK as null (backward compatible)
            not_found_count += 1
    
    print(f"Migration completed:")
    print(f"  - Migrated: {migrated_count} profiles")
    print(f"  - Multiple matches (used most recent): {multiple_matches_count} profiles")
    print(f"  - Not found (left as null): {not_found_count} profiles")


def reverse_migrate_position_assignments(apps, schema_editor):
    """
    Reverse migration: Set Profile.position from positionFK if available.
    """
    Profile = apps.get_model('HRMS_App', 'Profile')
    
    profiles_with_positionFK = Profile.objects.filter(positionFK__isnull=False)
    
    for profile in profiles_with_positionFK:
        if profile.positionFK:
            profile.position = profile.positionFK.position_name
            profile.save(update_fields=['position'])


class Migration(migrations.Migration):

    dependencies = [
        ("HRMS_App", "0044_position_companyfk"),
    ]

    operations = [
        # Add description field to Position
        migrations.AddField(
            model_name="position",
            name="description",
            field=models.TextField(
                blank=True,
                help_text="Optional description to distinguish positions with the same name",
                null=True,
            ),
        ),
        # Add created_at field to Position
        # Set default to now for existing records, new records will use auto_now_add
        migrations.AddField(
            model_name="position",
            name="created_at",
            field=models.DateTimeField(
                default=django.utils.timezone.now,
                help_text="Timestamp when position was created",
            ),
        ),
        # Remove unique_together constraint from Position
        migrations.AlterUniqueTogether(
            name="position",
            unique_together=set(),
        ),
        # Add positionFK ForeignKey to Profile
        migrations.AddField(
            model_name="profile",
            name="positionFK",
            field=models.ForeignKey(
                blank=True,
                help_text="Foreign key to Position model for tracking assigned position instance",
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="assigned_profiles",
                to="HRMS_App.position",
            ),
        ),
        # Migrate existing data
        migrations.RunPython(
            migrate_position_assignments,
            reverse_migrate_position_assignments,
        ),
    ]

