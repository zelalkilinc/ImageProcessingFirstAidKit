# Roboflow Version 5 API 

# ============ ROBOFLOW API AYARLARI ============
API_KEY = "RnKu7kbVfIwAT863Whq9"
PROJECT_NAME = "first-aid-kid-xssbe"
MODEL_VERSION = 4  # Version 4 kullanılıyor

# ============ GEREKLİ MALZEMELER LİSTESİ ============
REQUIRED_ITEMS = {
    "Band Aid", 
    "Bandages", 
    "Cotton", 
    "Scissors", 
    "Surgical Gloves", 
    "Thermometer", 
    "Tweezers"
}

# ============ MODEL AYARLARI ============
DEFAULT_CONFIDENCE = 50  # Minimum güven skoru (%)
DEFAULT_OVERLAP = 50     # Overlap threshold (%)
MIN_BOX_SIZE = 50        # Minimum bounding box boyutu (piksel)
