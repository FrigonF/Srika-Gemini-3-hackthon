
from PySide6.QtWidgets import QMainWindow, QWidget, QHBoxLayout, QStackedWidget, QVBoxLayout, QPushButton, QLabel, QFrame
from PySide6.QtCore import Qt
from srika_native.managers.inventory_manager import InventoryManager
from srika_native.managers.store_service import StoreService
from srika_native.ui.store_page import StorePage
from srika_native.ui.inventory_page import InventoryPage

class SidebarButton(QPushButton):
    def __init__(self, text, icon_text, page_index, parent_window):
        super().__init__()
        self.page_index = page_index
        self.parent_window = parent_window
        self.setCheckable(True)
        self.setText(f"{icon_text}  {text}")
        self.setStyleSheet("""
            QPushButton {
                color: #888;
                background: transparent;
                border: none;
                text-align: left;
                padding: 15px;
                font-size: 14px;
                border-radius: 8px;
            }
            QPushButton:hover { background-color: #1f222e; color: white; }
            QPushButton:checked { 
                background-color: #1f222e; 
                color: #00bcd4; 
                border-left: 3px solid #00bcd4;
            }
        """)
        self.clicked.connect(self._on_click)

    def _on_click(self):
        self.parent_window.switch_page(self.page_index)
        # Uncheck others (handled by logic or QButtonGroup manually if strict)

class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("SRIKA Native")
        self.resize(1200, 800)
        self.setStyleSheet("background-color: #13151f;")
        
        # Keep window always on top
        self.setWindowFlags(self.windowFlags() | Qt.WindowStaysOnTopHint)

        # Managers
        self.inv_manager = InventoryManager()
        self.store_service = StoreService(self.inv_manager)

        # UI Setup
        central = QWidget()
        self.setCentralWidget(central)
        main_layout = QHBoxLayout(central)
        main_layout.setContentsMargins(0, 0, 0, 0)
        main_layout.setSpacing(0)

        # --- LEFT SIDEBAR ---
        sidebar = QFrame()
        sidebar.setFixedWidth(250)
        sidebar.setStyleSheet("background-color: #0e1016; border-right: 1px solid #1f222e;")
        sidebar_layout = QVBoxLayout(sidebar)
        
        # Logo
        logo = QLabel("SRIKA")
        logo.setStyleSheet("color: white; font-size: 28px; font-weight: bold; margin: 20px;")
        sidebar_layout.addWidget(logo)

        # Navigation
        self.buttons = []
        
        # Existing Pages (Mocked)
        btn_dash = self._add_nav_btn("Dashboard", "🏠", 0, sidebar_layout)
        btn_map = self._add_nav_btn("Control Mapping", "🎮", 1, sidebar_layout)
        btn_game = self._add_nav_btn("Game Output", "🎯", 2, sidebar_layout)
        
        sidebar_layout.addSpacing(20)
        lbl_store = QLabel("MARKETPLACE")
        lbl_store.setStyleSheet("color: #555; font-size: 10px; font-weight: bold; padding-left: 15px;")
        sidebar_layout.addWidget(lbl_store)
        
        # NEW BUTTONS
        btn_store = self._add_nav_btn("Store", "🛒", 3, sidebar_layout)
        btn_inv = self._add_nav_btn("Inventory", "🎒", 4, sidebar_layout)

        sidebar_layout.addStretch()
        main_layout.addWidget(sidebar)

        # --- MAIN CONTENT AREA ---
        self.stack = QStackedWidget()
        main_layout.addWidget(self.stack)

        # Page 0: Dashboard (Stub)
        self.stack.addWidget(QLabel("Dashboard Placeholder", alignment=Qt.AlignCenter))
        
        # Page 1: Mapping (Stub)
        self.stack.addWidget(QLabel("Mapping Placeholder", alignment=Qt.AlignCenter))
        
        # Page 2: Output (Stub)
        self.stack.addWidget(QLabel("Output Placeholder", alignment=Qt.AlignCenter))
        
        # Page 3: STORE (Real)
        self.store_page = StorePage(self.store_service)
        self.stack.addWidget(self.store_page)
        
        # Page 4: INVENTORY (Real)
        self.inventory_page = InventoryPage(self.inv_manager)
        self.stack.addWidget(self.inventory_page)

        # Init
        btn_dash.click()

    def _add_nav_btn(self, text, icon, index, layout):
        btn = SidebarButton(text, icon, index, self)
        layout.addWidget(btn)
        self.buttons.append(btn)
        return btn

    def switch_page(self, index):
        self.stack.setCurrentIndex(index)
        # Update button states
        for btn in self.buttons:
            btn.setChecked(btn.page_index == index)
