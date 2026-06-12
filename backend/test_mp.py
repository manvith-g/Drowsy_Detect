import os
import sys

print("Python version:", sys.version)
print("Python executable:", sys.executable)

try:
    # pyrefly: ignore [missing-import]
    import mediapipe as mp
    print("MediaPipe imported successfully.")
    print("MediaPipe path:", mp.__path__)
    print("MediaPipe dir:", dir(mp))
    
    # Try importing solutions explicitly
    try:
        # pyrefly: ignore [missing-import]
        import mediapipe.python.solutions as solutions
        print("Imported mediapipe.python.solutions successfully.")
    except Exception as e:
        print("Failed to import mediapipe.python.solutions:", e)
        
    try:
        # pyrefly: ignore [missing-import]
        from mediapipe.python.solutions import face_detection
        print("Imported face_detection from python.solutions successfully.")
    except Exception as e:
        print("Failed to import face_detection from python.solutions:", e)
        
except Exception as e:
    print("Failed to import mediapipe:", e)
