import tensorflow as tf
import numpy as np
from PIL import Image

# Load model
model = tf.keras.models.load_model(
    "roadguard_model.keras",
    compile=False
)

# Load test image
image = Image.open(
    "test3.jpg"
).convert("RGB")

image = image.resize((224, 224))

image = np.array(image) / 255.0

image = np.expand_dims(
    image,
    axis=0
)

prediction = model.predict(
    image,
    verbose=0
)[0][0]

print("Raw Prediction:", prediction)

if prediction > 0.5:
    print(
        f"Pothole Detected ({prediction * 100:.2f}%)"
    )
else:
    print(
        f"Normal Road ({(1-prediction) * 100:.2f}%)"
    )