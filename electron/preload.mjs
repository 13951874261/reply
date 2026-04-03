import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('wliDesktop', {
  openWeChat: () => {
    // Windows 桌面协议，可能因系统/微信版本不同而无效
    window.open('weixin://', '_blank');
  },
});

