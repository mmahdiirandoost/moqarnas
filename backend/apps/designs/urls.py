from django.urls import path
from .views import (
    DesignPackageListCreateView, DesignPackageDetailView,
    DesignApproveView, DesignRejectView,
    DesignImageCreateView, DesignMaterialListCreateView,
)

urlpatterns = [
    path('', DesignPackageListCreateView.as_view(), name='design-list-create'),
    path('<int:pk>/', DesignPackageDetailView.as_view(), name='design-detail'),
    path('<int:pk>/approve/', DesignApproveView.as_view(), name='design-approve'),
    path('<int:pk>/reject/', DesignRejectView.as_view(), name='design-reject'),
    path('<int:design_id>/images/', DesignImageCreateView.as_view(), name='design-images'),
    path('<int:design_id>/materials/', DesignMaterialListCreateView.as_view(), name='design-materials'),
]
