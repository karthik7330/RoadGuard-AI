from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware

import tensorflow as tf
import numpy as np
from PIL import Image
import io

# Create FastAPI App
app = FastAPI()

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load Model
print("Loading model...")

model = tf.keras.models.load_model(
    "roadguard_model.h5",
    compile=False
)

print("Model loaded successfully!")

IMG_SIZE = 224


@app.get("/")
def home():
    return {
        "message": "RoadGuard AI Backend Running"
    }


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    try:

        contents = await file.read()

        image = Image.open(
            io.BytesIO(contents)
        ).convert("RGB")

        image = image.resize(
            (IMG_SIZE, IMG_SIZE)
        )

        image = np.array(image).astype("float32")

        # Same preprocessing used during training
        image = image / 255.0

        image = np.expand_dims(
            image,
            axis=0
        )

        prediction = model.predict(
            image,
            verbose=0
        )[0][0]

        print(
            f"Raw Prediction: {prediction}"
        )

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
            ),
            "raw_prediction": round(
                float(prediction),
                4
            )
        }

    except Exception as e:

        print(
            "Prediction Error:",
            str(e)
        )

        return {
            "error": str(e)
        }