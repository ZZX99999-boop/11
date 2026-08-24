const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

// 数据文件路径
const DATA_FILE = path.join(__dirname, 'data.json');

// ================================================================
//  数据读写
// ================================================================

function readData() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const raw = fs.readFileSync(DATA_FILE, 'utf8');
            return JSON.parse(raw);
        }
    } catch (e) {
        console.error('读取数据失败:', e);
    }
    return getDefaultData();
}

function writeData(data) {
    // 自动备份
    if (fs.existsSync(DATA_FILE)) {
        fs.copyFileSync(DATA_FILE, `${DATA_FILE}.backup`);
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function getDefaultData() {
    const now = new Date().toISOString();
    const dateStr = now.slice(0, 10);
    return {
        inventory: [
            { id: 'r1', variety: '猫山王', type: 'raw', qty: 25, owner: 'self', customerId: null, note: '自有批次A', createdAt: dateStr },
            { id: 'r2', variety: '金枕', type: 'raw', qty: 18, owner: 'self', customerId: null, note: '自有批次B', createdAt: dateStr },
            { id: 'c1r1', variety: '猫山王', type: 'raw', qty: 30, owner: 'customer', customerId: 'c1', note: '客户A-批次1', createdAt: dateStr },
            { id: 'p1', variety: '猫山王果肉', type: 'product', qty: 10, owner: 'self', customerId: null, note: '自有生产', createdAt: dateStr },
            { id: 'c1p1', variety: '猫山王果肉', type: 'product', qty: 8, owner: 'customer', customerId: 'c1', note: '客户A-生产', createdAt: dateStr },
        ],
        orders: [
            {
                id: 'o1',
                type: 'customer',
                customerId: 'c1',
                status: 'completed',
                note: '第一批加工',
                ingredients: [{ variety: '猫山王', qty: 10 }],
                outputs: [{ name: '猫山王果肉', qty: 6 }],
                createdAt: new Date().toLocaleString('zh-CN'),
                updatedAt: new Date().toLocaleString('zh-CN')
            }
        ],
        transferRecords: [],
        outRecords: [],
        operationLogs: [
            { id: 'l1', type: '入库', detail: '自有 带核 猫山王 25箱', time: new Date().toLocaleString('zh-CN') },
            { id: 'l2', type: '入库', detail: '客户 张三水果行 带核 猫山王 30箱', time: new Date().toLocaleString('zh-CN') },
            { id: 'l3', type: '生产', detail: '客户生产单 #o1 客户 张三水果行', time: new Date().toLocaleString('zh-CN') },
        ],
        customers: [
            { id: 'c1', name: '张三水果行' },
            { id: 'c2', name: '李记食品' },
        ],
        settings: {
            varieties: ['猫山王', '黑刺', '金枕', '干尧'],
        },
        lastUpdated: now
    };
}

// ================================================================
//  API 路由
// ================================================================

// 获取所有数据
app.get('/api/data', (req, res) => {
    const data = readData();
    res.json({ success: true, data });
});

// 保存所有数据
app.post('/api/data', (req, res) => {
    try {
        const newData = req.body;
        newData.lastUpdated = new Date().toISOString();
        writeData(newData);
        res.json({ success: true, message: '数据保存成功', lastUpdated: newData.lastUpdated });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// 获取单个集合
app.get('/api/:collection', (req, res) => {
    const data = readData();
    const collection = req.params.collection;
    if (data[collection] !== undefined) {
        res.json({ success: true, data: data[collection] });
    } else {
        res.status(404).json({ success: false, error: 'Collection not found' });
    }
});

// 添加记录
app.post('/api/:collection', (req, res) => {
    try {
        const data = readData();
        const collection = req.params.collection;
        if (data[collection] === undefined) {
            return res.status(404).json({ success: false, error: 'Collection not found' });
        }
        const newItem = { ...req.body, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), createdAt: new Date().toISOString() };
        data[collection].push(newItem);
        data.lastUpdated = new Date().toISOString();
        writeData(data);
        res.json({ success: true, data: newItem });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// 更新记录
app.put('/api/:collection/:id', (req, res) => {
    try {
        const data = readData();
        const collection = req.params.collection;
        const id = req.params.id;
        if (data[collection] === undefined) {
            return res.status(404).json({ success: false, error: 'Collection not found' });
        }
        const index = data[collection].findIndex(item => item.id === id);
        if (index === -1) {
            return res.status(404).json({ success: false, error: 'Record not found' });
        }
        data[collection][index] = { ...data[collection][index], ...req.body, updatedAt: new Date().toISOString() };
        data.lastUpdated = new Date().toISOString();
        writeData(data);
        res.json({ success: true, data: data[collection][index] });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// 删除记录
app.delete('/api/:collection/:id', (req, res) => {
    try {
        const data = readData();
        const collection = req.params.collection;
        const id = req.params.id;
        if (data[collection] === undefined) {
            return res.status(404).json({ success: false, error: 'Collection not found' });
        }
        data[collection] = data[collection].filter(item => item.id !== id);
        data.lastUpdated = new Date().toISOString();
        writeData(data);
        res.json({ success: true, message: '删除成功' });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// 导出数据
app.get('/api/export', (req, res) => {
    const data = readData();
    res.json(data);
});

// 导入数据
app.post('/api/import', (req, res) => {
    try {
        const newData = req.body;
        if (!newData.inventory || !newData.customers) {
            return res.status(400).json({ success: false, error: 'Invalid data format' });
        }
        newData.lastUpdated = new Date().toISOString();
        writeData(newData);
        res.json({ success: true, message: '导入成功' });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// 重置数据
app.post('/api/reset', (req, res) => {
    try {
        const defaultData = getDefaultData();
        defaultData.lastUpdated = new Date().toISOString();
        writeData(defaultData);
        res.json({ success: true, message: '重置成功' });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        dataExists: fs.existsSync(DATA_FILE),
        dataSize: fs.existsSync(DATA_FILE) ? fs.statSync(DATA_FILE).size : 0
    });
});

// 启动服务器
app.listen(PORT, () => {
    console.log(`🚀 服务器已启动`);
    console.log(`📍 http://localhost:${PORT}`);
    console.log(`📁 数据文件: ${DATA_FILE}`);
    console.log(`🌐 API 地址: http://localhost:${PORT}/api/data`);
});