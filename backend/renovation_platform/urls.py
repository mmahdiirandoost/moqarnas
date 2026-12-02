from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework_simplejwt.views import TokenRefreshView

admin.site.site_header = "moqarnas administration"
admin.site.site_title = "moqarnas admin"

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('apps.users.urls')),
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/projects/', include('apps.projects.urls')),
    path('api/designs/', include('apps.designs.urls')),
    path('api/contractors/', include('apps.contractors.urls')),
    path('api/payments/', include('apps.payments.urls')),
    path('api/ai/', include('apps.ai_design.urls')),
    path('api/room3d/', include('apps.room3d.urls')),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
