# GOLO 够游 · 手机端 App

GOLO 是可安装的渐进式 Web 应用（PWA）。首次通过 HTTPS 打开并完成缓存后，可从主屏幕离线运行示例规划、地图、路线编辑和手动打卡。数据保存在当前浏览器或独立应用的本地空间。模拟 AI、地图和交通估算在界面有明确标识。

- iPhone：在 Safari 打开页面，使用「分享」→「添加到主屏幕」。如界面提供「作为 Web App 打开」，保持开启。
- Android：使用 Chrome 打开页面，通过菜单选择「安装应用」或「添加到主屏幕」。

本地可通过 `python3 -m http.server 8000` 启动并在浏览器打开 `http://localhost:8000/`。生产部署使用 HTTPS，在 GitHub Pages 选择部署分支 main 和根目录。升级离线资源时同步更新 sw.js 的缓存版本。
