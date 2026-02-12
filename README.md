# Alive-OK MVP (Electron Windows + Node.js API + Postgres)

MVP theo yêu cầu:
- Check-in "TÔI VẪN ỔN" gửi theo *tất cả scenario đang bật* đến người nhận đã chọn.
- Overdue (quá hạn) theo từng scenario, có lặp lại.
- Chống spam cho check-in (cooldown theo scenario).
- Mời theo ID dạng A0001..., xem tên + avatar mờ để xác nhận.
- Inbox trong app + thông báo Windows khi app đang chạy (kể cả chạy nền ở tray).
- Profile: avatar, tên, copy ID.
- UI: bottom navigation 4 tab + nền trắng aurora hồng/xanh (animated).

## 0) Yêu cầu môi trường
- Node.js 24+ (Electron 40.x đi kèm Node 24.x)
- Docker Desktop (để chạy Postgres nhanh) **hoặc** Postgres cài sẵn.

## 1) Chạy local (dev)

### 1.1. Postgres
```bash
cd infra
docker compose up -d
```

### 1.2. API
```bash
cd apps/api
cp .env.example .env
npm i
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

API chạy: http://localhost:4010

### 1.3. Desktop
```bash
cd apps/desktop
cp .env.example .env
npm i
npm run dev
```

## 2) Build Windows
```bash
cd apps/desktop
npm run build
```

Installer/Output ở `apps/desktop/release/`.

## 3) Notes
- OAuth Google/Facebook: skeleton ở API, UI **đang ẩn** nếu chưa set ENV.
- Thông báo Windows: hoạt động khi app đang chạy (có tray để chạy nền). Inbox luôn lưu server để xem lại.

