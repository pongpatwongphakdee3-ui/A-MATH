# A‑Math Solo Pastel

เกม A‑Math แบบเล่นคนเดียว สร้างใหม่เป็นเว็บแอปโทนพาสเทลมินิมอล ใช้ build ตัวอย่างที่ให้มาเป็น reference ด้าน flow/ระบบ แต่ไม่ได้คัดลอก texture, sprite หรือ asset เดิม

## เปิดเล่น

วิธีง่ายสุด: ดับเบิลคลิก `index.html` แล้วเปิดด้วย Chrome, Edge หรือ Firefox รุ่นปัจจุบัน

ถ้าต้องการทดสอบแบบ PWA/local server:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1
```

จากนั้นเปิด `http://127.0.0.1:8787/`

## สิ่งที่ทำแล้ว

- เล่นคนเดียวเท่านั้น ไม่มีผู้เล่น 2 และไม่มีออนไลน์
- UI ใหม่โทนพาสเทล มินิมอล โค้ง ๆ นุ่ม ๆ
- Responsive สำหรับ desktop, mobile และ iPad/tablet
- กระดาน 15 × 15, rack 8 ตัว, ถุงเบี้ย 100 ตัว
- วางด้วยการคลิกหรือ drag-and-drop
- ตรวจตาแรกผ่านดาวกลาง, ตาถัดไปต้องเชื่อมกับสมการเดิม
- ตรวจสมการหลักและสมการไขว้
- รองรับ `+ − × ÷ =`, เบี้ย `±`, `×/÷`, blank `◇`
- blank เลือกแทน 0–20 หรือเครื่องหมายได้
- exact fraction arithmetic ไม่พลาดจากทศนิยมลอยตัว
- ตรวจ operator precedence, เลขลบ, หารศูนย์, เลขนำศูนย์, เลขติดกันเกิน 3 หลัก
- คิดคะแนนช่อง ×2/×3 เบี้ย, ×2/×3 สมการ และโบนัสใช้ครบ 8 เบี้ย +40
- สลับเบี้ยหลายตัว, ผ่านตา, สรุปคะแนนจบเกม
- Tutorial, settings, sound feedback, auto-save, PWA manifest/service worker

## QA

รันชุดทดสอบ:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\qa-browser.ps1
```

QA จะเปิด Chrome/Edge แบบ background แล้วตรวจ:

- render กระดาน 225 ช่องและ rack 8 ตัว
- distribution รวม 100 เบี้ย
- valid/invalid equation
- precedence, multiple equals, fractions, unary minus
- blank/double-sign, premade number tile adjacency
- gap move, single-tile cross equation
- exchange flow
- desktop/mobile/iPad layout

ภาพตรวจล่าสุด:

- `qa-home.png`
- `qa-mobile.png`
- `qa-ipad.png`

## หมายเหตุเรื่องงานภาพ

งานภาพตั้งใจให้ต่างจากตัวอย่าง: ใช้ CSS gradients, soft glass panels, pastel bonus cells และ rounded tile system ใหม่ทั้งหมด เพื่อให้ได้ mood นุ่ม ๆ น่ารัก แต่ยังอ่านง่ายเวลาเล่นจริง
