
import sys
import os
from PySide6.QtWidgets import QApplication
from srika_native.ui.mainwindow import MainWindow

def main():
    # Ensure HighDPI scaling
    os.environ["QT_AUTO_SCREEN_SCALE_FACTOR"] = "1"
    
    app = QApplication(sys.argv)
    app.setStyle("Fusion")
    
    window = MainWindow()
    window.show()
    
    sys.exit(app.exec())

if __name__ == "__main__":
    main()
