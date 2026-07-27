import tensorflow as tf

print("Loading model...")

model = tf.keras.models.load_model(
    "roadguard_model.h5",
    compile=False
)

print("SUCCESS!")