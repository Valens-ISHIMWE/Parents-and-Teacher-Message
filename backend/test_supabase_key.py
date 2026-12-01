import os
import urllib.request
import urllib.error
from dotenv import load_dotenv

load_dotenv(override=True)

url = os.getenv("SUPABASE_URL", "").rstrip("/")
key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")

print("Supabase URL:", url)
print("API key loaded:", bool(key))
print("API key prefix:", key[:10] if key else "MISSING")
print("API key length:", len(key))

request = urllib.request.Request(
    url + "/auth/v1/user",
    headers={
        "apikey": key,
        "Authorization": "Bearer invalid-test-token"
    }
)

try:
    response = urllib.request.urlopen(request, timeout=20)
    print("HTTP status:", response.status)
    print("Response:", response.read().decode()[:500])

except urllib.error.HTTPError as error:
    print("HTTP status:", error.code)
    print("Response:", error.read().decode()[:500])

except Exception as error:
    print("Connection error:", str(error))
