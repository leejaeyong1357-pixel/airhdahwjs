// 화면(위젯)과 본체 사이의 통로
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("presenter", {
  getScript: () => ipcRenderer.invoke("script:get"),
  getNarration: () => ipcRenderer.invoke("narration:get"),
  getModel: name => ipcRenderer.invoke("model:get", name),
  info: () => ipcRenderer.invoke("app:info"),
  pptGoto: n => ipcRenderer.send("ppt:goto", n),
  setMouseOver: over => ipcRenderer.send("mouse:over", !!over),
  moveBy: (dx, dy) => ipcRenderer.send("win:moveBy", dx, dy),
  quit: () => ipcRenderer.send("app:quit"),
  onCommand: fn => ipcRenderer.on("cmd", (_e, c) => fn(c)),
});
