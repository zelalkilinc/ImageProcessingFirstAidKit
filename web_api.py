from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
from roboflow import Roboflow
import io
import base64
import numpy as np
import cv2

# Config dosyasını import et
import config

app = Flask(__name__)
CORS(app)  # Web arayüzünün API'ye erişmesine izin verir

# ============ ROBOFLOW MODEL YÜKLEME ============
print("🔄 Roboflow Model Yükleniyor...")
print(f"   Proje: {config.PROJECT_NAME}")
print(f"   Version: {config.MODEL_VERSION}")

try:
    rf = Roboflow(api_key=config.API_KEY)
    project = rf.workspace().project(config.PROJECT_NAME)
    model = project.version(config.MODEL_VERSION).model
    print("✅ Model başarıyla yüklendi!")
except Exception as e:
    print(f"❌ Model yükleme hatası: {e}")
    model = None

@app.route('/api/analyze', methods=['POST'])
def analyze_first_aid_kit():
    """İlk yardım çantası fotoğrafını analiz eder"""
    
    if model is None:
        return jsonify({'error': 'Model yüklenmedi'}), 500
    
    try:
        # Gönderilen dosyayı al
        if 'image' not in request.files:
            return jsonify({'error': 'Fotoğraf gönderilmedi'}), 400
        
        file = request.files['image']
        
        # Görüntüyü aç
        image = Image.open(file.stream)
        image_array = np.array(image)
        
        # OpenCV formatına çevir
        image_cv = cv2.cvtColor(image_array, cv2.COLOR_RGB2BGR)
        
        # ====================================
        # ROBOFLOW VERSION 5 TAHMİN
        # ====================================
        predictions_response = model.predict(
            image_cv,
            confidence=config.DEFAULT_CONFIDENCE,
            overlap=config.DEFAULT_OVERLAP
        ).json()
        
        predictions = predictions_response.get('predictions', [])
        print(f"📊 Roboflow'dan {len(predictions)} tespit alındı")
        
        # Tahmin yoksa boş döndür
        if not predictions:
            return jsonify({
                'overallStatus': 'incomplete',
                'imageData': '',
                'detections': [],
                #'presentItems': [],
                'missingItems': [
                    {'name': item, 'description': f'{item} tespit edilemedi'} 
                    for item in config.REQUIRED_ITEMS
                ]
            })
        
        # Tespitleri işle
        present_items = []
        detections_normalized = []
        
        # Görüntü boyutlarını al
        img_height, img_width = image_array.shape[:2]
        
        for pred in predictions:
            # Roboflow formatı: (x_center, y_center, width, height)
            x_center = pred.get('x', 0)
            y_center = pred.get('y', 0)
            width = pred.get('width', 0)
            height = pred.get('height', 0)
            confidence = pred.get('confidence', 0)
            class_name = pred.get('class', 'Unknown')
            
            # Çok küçük kutuları filtrele
            if width < config.MIN_BOX_SIZE or height < config.MIN_BOX_SIZE:
                continue
            
            # Center'dan köşe koordinatlarına çevir
            x_min = x_center - (width / 2)
            y_min = y_center - (height / 2)
            
            # Normalize et (0-1 arası)
            norm_x = max(0, min(1, x_min / img_width))
            norm_y = max(0, min(1, y_min / img_height))
            norm_width = max(0, min(1, width / img_width))
            norm_height = max(0, min(1, height / img_height))
            
            detections_normalized.append({
                'name': class_name,
                'confidence': float(confidence),
                'bbox': [norm_x, norm_y, norm_width, norm_height],
                'status': 'detected'
            })
            
            present_items.append({
                'name': class_name,
                'description': f"{class_name} tespit edildi (Güven: {int(confidence*100)}%)"
            })
        
        # Tespit edilen vs eksik
        detected_names = {pred.get('class') for pred in predictions}
        missing_items = []
        
        for item in config.REQUIRED_ITEMS:
            if item not in detected_names:
                missing_items.append({
                    'name': item,
                    'description': f'{item} çantanızda tespit edilemedi. Eklenmesi önerilir.'
                })
        
        # Görüntüyü base64'e çevir
        buffered = io.BytesIO()
        image.save(buffered, format="PNG")
        img_str = base64.b64encode(buffered.getvalue()).decode()
        image_data_url = f"data:image/png;base64,{img_str}"
        
        # Response
        response = {
            'overallStatus': 'complete' if len(missing_items) == 0 else 'incomplete',
            'imageData': image_data_url,
            'detections': detections_normalized,
            #'presentItems': present_items,
            'missingItems': missing_items
        }
        
        print(f"✅ Analiz tamamlandı: {len(present_items)} mevcut, {len(missing_items)} eksik")
        return jsonify(response)
        
    except Exception as e:
        print(f"❌ Hata: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@app.route('/api/health', methods=['GET'])
def health_check():
    """API sağlık kontrolü"""
    return jsonify({
        'status': 'ok',
        'message': 'API çalışıyor',
        'model_loaded': model is not None,
        'version': config.MODEL_VERSION
    })


if __name__ == '__main__':
    print("=" * 60)
    print("İlk Yardım Çantası Analiz API'si")
    print("=" * 60)
    print(f"🚀 API Adresi: http://localhost:5000")
    print(f"📦 Model Version: {config.MODEL_VERSION}")
    print(f"🧪 Test: http://localhost:5000/api/health")
    print("=" * 60)
    app.run(debug=True, port=5000, host='0.0.0.0')
