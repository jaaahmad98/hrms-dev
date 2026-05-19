from rest_framework.routers import DefaultRouter

from .views import LeaveApplicationViewSet, LeaveTypeViewSet

router = DefaultRouter()
router.register(r"leave-types", LeaveTypeViewSet, basename="leave-type")
router.register(r"leave-applications", LeaveApplicationViewSet,
                basename="leave-application")

urlpatterns = router.urls
