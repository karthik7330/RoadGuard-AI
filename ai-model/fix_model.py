import tensorflow as tf

# LOAD OLD MODEL
model = tf.keras.models.load_model(
    "models/mobilenetv2_pothole_model.h5",
    compile=False
)

# SAVE NEW COMPATIBLE MODEL
model.save(
    "mobilenetv2_pothole_model_fixed.h5"
)

print("Model fixed successfully!")