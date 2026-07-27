import tensorflow as tf
import numpy as np
from PIL import Image

IMG_SIZE = 224

model = tf.keras.models.load_model(
    "mobilenetv2_pothole_model.h5"
)

image_path = "test.jpg"

image = Image.open(image_path)

image = image.resize((IMG_SIZE, IMG_SIZE))

image = np.array(image) / 255.0

image = np.expand_dims(image, axis=0)

prediction = model.predict(image)[0][0]

if prediction > 0.5:
    print("Pothole Detected")
else:
    print("Normal Road")

print("Confidence:", prediction * 100)