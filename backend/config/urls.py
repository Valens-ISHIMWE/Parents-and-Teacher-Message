from django.contrib import admin
from django.urls import path, include


urlpatterns = [

    # Django administration
    path('admin/', admin.site.urls),

    # Parent-Teacher Messaging API
    path('api/', include('messaging.urls')),

]