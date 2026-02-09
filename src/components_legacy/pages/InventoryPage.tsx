
import React, { useState, useEffect } from 'react';
import { Package, Trash2, Play } from 'lucide-react';

interface InventoryItem {
    id: string;
    name: string;
    game: string;
    version: string;
    active: boolean;
}

export function InventoryPage() {
    const [items, setItems] = useState<InventoryItem[]>([]);

    useEffect(() => {
        // Mock Data - replace with IPC fetch
        setItems([
            { id: 'asphalt9_default', name: 'Asphalt 9 Default', game: 'Asphalt 9', version: '1.0', active: true }
        ]);
    }, []);

    const handleActivate = (id: string) => {
        console.log(`Activating ${id}`);
        if ((window as any).electronAPI) {
            (window as any).electronAPI.sendToPython(`CMD:ACTIVATE:${id}`);
        }
        // Update local state for immediate feedback
        setItems(prev => prev.map(i => ({ ...i, active: i.id === id })));
    };

    const handleDelete = (id: string) => {
        console.log(`Deleting ${id}`);
        setItems(prev => prev.filter(i => i.id !== id));
    };

    return (
        <div className="p-8 h-full bg-[#13151f] text-white overflow-y-auto">
            <h1 className="text-3xl font-bold mb-8">My Inventory</h1>

            <div className="space-y-4">
                {items.map(item => (
                    <div key={item.id} className="bg-[#1f222e] rounded-xl p-4 border border-gray-700 flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <div className={`p-3 rounded-full ${item.active ? 'bg-cyan-500/20 text-cyan-400' : 'bg-gray-700/50 text-gray-400'}`}>
                                <Package size={24} />
                            </div>
                            <div>
                                <h3 className={`text-lg font-bold ${item.active ? 'text-cyan-400' : 'text-white'}`}>{item.name}</h3>
                                <span className="text-sm text-gray-400">{item.game} • v{item.version}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            {item.active ? (
                                <span className="px-4 py-2 bg-cyan-500/10 border border-cyan-500/50 text-cyan-400 rounded-lg font-bold text-sm">
                                    ACTIVE
                                </span>
                            ) : (
                                <button
                                    onClick={() => handleActivate(item.id)}
                                    className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg transition-colors"
                                >
                                    <Play size={16} /> Activate
                                </button>
                            )}

                            {!item.active && (
                                <button
                                    onClick={() => handleDelete(item.id)}
                                    className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                                >
                                    <Trash2 size={18} />
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
