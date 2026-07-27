import tensorflow as tf

# LOAD OLD MODEL
model = tf.keras.models.load_model(
    "models/mobilenetv2_pothole_model.h5",
    compile=False
)

# SAVE IN NEW FORMAT
model.export("roadguard_model")

print("Model exported successfully!")