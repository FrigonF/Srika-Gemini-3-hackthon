
from PySide6.QtWidgets import QWidget, QVBoxLayout, QListWidget, QListWidgetItem, QLabel, QPushButton, QHBoxLayout, QMessageBox
from srika_native.managers.inventory_manager import InventoryManager

class InventoryItemWidget(QWidget):
    def __init__(self, item_data, parent_page):
        super().__init__()
        self.item_data = item_data
        self.parent_page = parent_page
        
        layout = QHBoxLayout(self)
        layout.setContentsMargins(10, 10, 10, 10)
        
        # Info
        info_layout = QVBoxLayout()
        name = QLabel(item_data['name'])
        name.setStyleSheet(f"color: {'#00bcd4' if item_data['active'] else 'white'}; font-size: 16px; font-weight: bold;")
        
        sub = QLabel(f"{item_data['game']} (v{item_data['version']})")
        sub.setStyleSheet("color: #aaa;")
        
        info_layout.addWidget(name)
        info_layout.addWidget(sub)
        layout.addLayout(info_layout)
        
        layout.addStretch()
        
        # Actions
        if not item_data['active']:
            btn_activate = QPushButton("ACTIVATE")
            btn_activate.setStyleSheet("background-color: #4caf50; color: white; border: none; padding: 8px; border-radius: 4px;")
            btn_activate.clicked.connect(self._on_activate)
            layout.addWidget(btn_activate)
            
            btn_delete = QPushButton("DELETE")
            btn_delete.setStyleSheet("background-color: #f44336; color: white; border: none; padding: 8px; border-radius: 4px;")
            btn_delete.clicked.connect(self._on_delete)
            layout.addWidget(btn_delete)
        else:
            lbl_active = QLabel("ACTIVE")
            lbl_active.setStyleSheet("color: #00bcd4; font-weight: bold; border: 1px solid #00bcd4; padding: 5px; border-radius: 4px;")
            layout.addWidget(lbl_active)

    def _on_activate(self):
        self.parent_page.activate_preset(self.item_data['id'])

    def _on_delete(self):
        self.parent_page.delete_preset(self.item_data['id'])

class InventoryPage(QWidget):
    def __init__(self, inventory_mgr: InventoryManager):
        super().__init__()
        self.inventory_mgr = inventory_mgr
        self.init_ui()

    def init_ui(self):
        self.layout = QVBoxLayout(self)
        
        header = QLabel("My Presets")
        header.setStyleSheet("color: white; font-size: 24px; font-weight: bold; margin-bottom: 20px;")
        self.layout.addWidget(header)
        
        self.list_widget = QListWidget()
        self.list_widget.setStyleSheet("background: transparent; border: none;")
        self.layout.addWidget(self.list_widget)
        
        self.refresh()

    def refresh(self):
        self.list_widget.clear()
        items = self.inventory_mgr.list_inventory()
        
        for item in items:
            widget = InventoryItemWidget(item, self)
            list_item = QListWidgetItem(self.list_widget)
            list_item.setSizeHint(widget.sizeHint())
            self.list_widget.setItemWidget(list_item, widget)

    def activate_preset(self, preset_id):
        try:
            self.inventory_mgr.set_active_preset(preset_id)
            self.refresh() # Update UI to show new active state
        except Exception as e:
            print(f"Activation Error: {e}")

    def delete_preset(self, preset_id):
        self.inventory_mgr.delete_preset(preset_id)
        self.refresh()
