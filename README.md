# 这是一个简单的日记应用

## 项目描述

项目使用：electron

项目结构：

```bash
Diary/
├── package.json       # 项目配置
├── main.js           # Electron主进程
├── preload.js        # 预加载脚本
└── src/
    ├── index.html    # 主界面
    ├── styles.css    # 样式文件
    └── renderer.js   # 渲染进程逻辑
```

已实现功能：
1. 日记存储：明文存储为.md文件，格式为yyyy-mm-dd.md
2. 编辑功能：支持加粗、字号调整、插入图片和视频
3. 多日记本：不同颜色区分，可创建/编辑/删除
4. 内置日历：完整日历功能，支持年月选择，有日记的日期用对应颜色标注，多篇日记用圆点标记
5. 特殊日子提醒：联网获取时间，启动时检查并弹窗通知，消息记录在消息菜单
6. 搜索功能：全文检索，按时间从近到远排序，点击跳转到对应日记
7. 设置功能：亮暗色主题切换、导出/导入日记（ZIP格式）
8. 动画效果：所有切换动画0.15-0.25s平滑过渡

启动方式：
```Powershell
npm start
```

- 主字体："Microsoft YaHei", "PingFang SC", "Source Han Sans CN", "Noto Sans CJK SC"
- 代码字体："Cascadia Code", "Fira Code", "JetBrains Mono", "Consolas"


## 项目演示

![](./readme/1.JPG)
