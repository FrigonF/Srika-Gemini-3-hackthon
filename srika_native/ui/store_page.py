
from PySide6.QtWidgets import QWidget, QVBoxLayout, QGridLayout, QLabel, QPushButton, QFrame, QScrollArea
from PySide6.QtCore import Qt, Signal
from srika_native.managers.store_service import StoreService

class StoreItemCard(QFrame):
    download_requested = Signal(str)

    def __init__(self, item_data):
        super().__init__()
        self.item_data = item_data
        self.setFrameShape(QFrame.StyledPanel)
        self.setStyleSheet("""
            QFrame {
                background-color: #252836;
                border-radius: 10px;
                border: 1px solid #3d4050;
            }
            QLabel { color: white; border: none; }
            QPushButton {
                background-color: #00bcd4;
                color: black;
                font-weight: bold;
                border-radius: 5px;
                padding: 5px;
                border: none;
            }
            QPushButton:hover { background-color: #26c6da; }
        """)
        
        layout = QVBoxLayout(self)
        
        name = QLabel(item_data['name'])
        name.setStyleSheet("font-size: 16px; font-weight: bold;")
        
        game = QLabel(f"Game: {item_data['game']}")
        game.setStyleSheet("color: #aaa; font-size: 12px;")
        
        desc = QLabel(item_data['description'])
        desc.setWordWrap(True)
        desc.setStyleSheet("color: #ccc; font-size: 13px; margin-top: 5px;")
        
        btn = QPushButton("GET")
        btn.setCursor(Qt.PointingHandCursor)
        btn.clicked.connect(self._on_download)
        
        layout.addWidget(name)
        layout.addWidget(game)
        layout.addWidget(desc)
        layout.addStretch()
        layout.addWidget(btn)

    def _on_download(self):
        self.download_requested.emit(self.item_data['id'])

class StorePage(QWidget):
    def __init__(self, store_service: StoreService):
        super().__init__()
        self.store_service = store_service
        self.init_ui()

    def init_ui(self):
        layout = QVBoxLayout(self)
        layout.setContentsMargins(20, 20, 20, 20)
        
        # Header
        header = QLabel("Preset Store")
        header.setStyleSheet("color: white; font-size: 24px; font-weight: bold;")
        layout.addWidget(header)
        
        # Grid Area
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setStyleSheet("background: transparent; border: none;")
        
        container = QWidget()
        self.grid = QGridLayout(container)
        self.grid.setSpacing(20)
        
        # Populate
        catalog = self.store_service.get_catalog()
        row, col = 0, 0
        for item in catalog:
            card = StoreItemCard(item)
            card.download_requested.connect(self.download_preset)
            self.grid.addWidget(card, row, col)
            col += 1
            if col > 2: # 3 Columns
                col = 0
                row += 1
                
        scroll.setWidget(container)
        layout.addWidget(scroll)

    def download_preset(self, preset_id):
        # In real app, show spinner here
        print(f"Downloading {preset_id}...")
        try:
            self.store_service.download_preset(preset_id)
            print("Download Complete!")
        except Exception as e:
            print(f"Error: {e}")
