from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware

import tensorflow as tf
import numpy as np

from PIL import Image

import io

# FastAPI App
app = FastAPI()

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load AI Model
model = tf.keras.models.load_model(
    "mobilenetv2_pothole_model.h5"
)

IMG_SIZE = 224

# Home Route
@app.get("/")
def home():

    return {
        "message": "RoadGuard AI Backend Running"
    }

# Prediction Route
@app.post("/predict")
async def predict(
    file: UploadFile = File(...)
):

    try:

        contents = await file.read()

        image = Image.open(
            io.BytesIO(contents)
        ).convert("RGB")

        image = image.resize(
            (IMG_SIZE, IMG_SIZE)
        )

        image = np.array(image) / 255.0

        image = np.expand_dims(
            image,
            axis=0
        )

        prediction = model.predict(image)[0][0]

        if prediction > 0.5:

            result = "Pothole Detected"

            confidence = prediction * 100

        else:

            result = "Normal Road"

            confidence = (1 - prediction) * 100

        return {

            "prediction": result,

            "confidence": round(
                float(confidence),
                2
            )
        }

    except Exception as e:

        return {
            "error": str(e)
        }