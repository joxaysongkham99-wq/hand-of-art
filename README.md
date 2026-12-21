# Hand of Art — เว็บไซต์แคตตาล็อกสินค้าแฮนด์เมด (3 ภาษา: ລາວ / ไทย / EN)

เว็บไซต์ Static แคตตาล็อกงานถักไหมพรมและของทำมือสไตล์ญี่ปุ่นมินิมอล สร้างด้วย HTML, CSS และ Vanilla JavaScript (ES6+) รองรับ 3 ภาษา (**ลาวเริ่มต้น**, ไทย, อังกฤษ) โดยแยกข้อมูลสินค้า โปรโมชัน และคำแปลไว้ในไฟล์ JSON ทั้งหมด เพื่อให้ Deploy บน **GitHub Pages** ได้ทันที และนำไปเชื่อมต่อกับแอป **Dart / Flutter** ในอนาคตได้สะดวก

---

## โครงสร้างโปรเจกต์

```text
Hand of Art/
├── index.html                  # หน้าเว็บหลัก + Language Switcher + Product & WhatsApp Modal
├── css/
│   └── styles.css              # สไตล์ Japanese Minimal & Cute + ฟอนต์ลาว/ไทย/อังกฤษ
├── js/
│   └── app.js                  # โค้ดสลับภาษา (localStorage), ดึง JSON, แกลเลอรี, WhatsApp Popup
├── data/
│   ├── i18n.json               # คำแปลข้อความ UI ทั้ง 3 ภาษา (lo / th / en)
│   ├── products.json           # ข้อมูลร้าน, เบอร์ WhatsApp, ลิงก์ Facebook, หมวดหมู่, สินค้า 8 ชิ้น
│   └── promotions.json         # ข้อมูลโปรโมชัน 3 รายการ (3 ภาษา)
├── images/
│   ├── brand-banner.jpg        # รูปแบรนด์หลัก (เชื่อมลิงก์ไป Facebook Page)
│   ├── hero-banner.svg         # รูปสำรอง/ตกแต่ง
│   ├── about-craft.svg         # รูปสำรอง/ตกแต่ง
│   └── products/               # รูปภาพสินค้า (SVG ตัวอย่าง เปลี่ยนเป็น JPG/PNG ได้)
└── README.md
```

---

## 1. ตั้งค่าเบอร์ WhatsApp และลิงก์ Facebook Page

เปิดไฟล์ `data/products.json` แล้วแก้ค่าในส่วน `"shop.socialLinks"`:

```json
"socialLinks": {
  "whatsappPhone": "+856 20 xxxx xxxx",
  "whatsappNumber": "85620xxxxxxxx",
  "instagram": "https://instagram.com/handofart.craft",
  "instagramLabel": "@handofart.craft",
  "facebook": "https://www.facebook.com/profile.php?id=61550791134176",
  "facebookLabel": "Hand of Art Handmade"
}
```

- `whatsappPhone`: เบอร์ที่จะแสดงให้ลูกค้าเห็นและกด **"คัดลอกเบอร์"** ใน Popup WhatsApp
- `whatsappNumber`: เบอร์แบบ **ไม่มีเครื่องหมาย `+` และไม่มีเว้นวรรค** เพื่อใช้สร้างลิงก์ `https://wa.me/...` สำหรับปุ่ม **"เปิดแชท WhatsApp"**
- `facebook`: ลิงก์เพจ Facebook ของร้าน (กดที่รูปแบรนด์หน้าแรก หน้า About หรือปุ่ม Facebook เพื่อเปิดในแท็บใหม่)

---

## 2. วิธีเพิ่ม / แก้ไขสินค้าและคำแปล 3 ภาษา

- **เพิ่ม/เปลี่ยนรูปสินค้า:** วางไฟล์รูปใน `images/products/` แล้วแก้ Path ใน `data/products.json` โดยใช้ Relative Path `./images/products/ชื่อไฟล์.jpg`
- **เปลี่ยนรูปแบรนด์หลัก:** เปลี่ยนไฟล์ `images/brand-banner.jpg` หรือแก้ค่า `"shop.brandImage"` ใน `data/products.json`
- **แก้ไขคำแปล UI:** เปิดไฟล์ `data/i18n.json` (แยกหมวด `lo`, `th`, `en`)
- **ระบบภาษา:** เว็บไซต์เริ่มต้นที่ภาษาลาว (`lo`) เสมอเมื่อเข้าครั้งแรก และบันทึกภาษาที่เลือกไว้ใน `localStorage` (`hoa_lang`) เพื่อให้รีเฟรชหน้าแล้วยังจำภาษาเดิมได้

ตัวอย่างสินค้าใน `data/products.json`:

```json
{
  "id": "hoa-009",
  "name": {
    "lo": "ພວງກຸນແຈສະຕໍເບີຣີ",
    "th": "พวงกุญแจสตรอว์เบอร์รีจิ๋ว",
    "en": "Mini Strawberry Keychain"
  },
  "category": "keychain",
  "price": 139,
  "originalPrice": 169,
  "isSale": true,
  "saleLabel": { "lo": "SALE -18%", "th": "SALE -18%", "en": "SALE -18%" },
  "featured": true,
  "images": ["./images/products/strawberry-1.jpg"],
  "description": {
    "lo": "ລາຍລະອຽດພາສາລາວ",
    "th": "รายละเอียดภาษาไทย",
    "en": "English description"
  },
  "size": { "lo": "6 ຊມ.", "th": "6 ซม.", "en": "6 cm" },
  "material": { "lo": "ໄໝພົມຄອດຕອນ", "th": "ไหมพรมคอตตอน", "en": "Cotton yarn" },
  "inStock": true
}
```

---

## 3. วิธีเปิดดูบนเครื่อง และ Deploy ขึ้น GitHub Pages

### เปิดทดสอบในเครื่อง
เปิดด้วย **Live Server** ใน VS Code หรือรัน:
```bash
python -m http.server 8080
```
แล้วเปิดเบราว์เซอร์ที่ `http://localhost:8080`

### Deploy ขึ้น GitHub Pages
```bash
git init
git add .
git commit -m "Update Hand of Art catalog: brand banner, WhatsApp modal, 3 languages"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```
จากนั้นไปที่ **Settings → Pages → Build and deployment** → เลือก `main` / `/ (root)` → กด **Save**

---

## 4. เชื่อมต่อกับแอป Dart / Flutter

URL ไฟล์ JSON บน GitHub Pages:
- `https://<USERNAME>.github.io/<REPO_NAME>/data/i18n.json`
- `https://<USERNAME>.github.io/<REPO_NAME>/data/products.json`
- `https://<USERNAME>.github.io/<REPO_NAME>/data/promotions.json`

### ตัวอย่าง Dart Model รองรับ 3 ภาษา (`lo` / `th` / `en`)

```dart
class LocalizedText {
  final String lo;
  final String th;
  final String en;

  const LocalizedText({
    required this.lo,
    required this.th,
    required this.en,
  });

  factory LocalizedText.fromJson(dynamic json) {
    if (json is String) {
      return LocalizedText(lo: json, th: json, en: json);
    }
    final map = json as Map<String, dynamic>? ?? {};
    return LocalizedText(
      lo: map['lo'] as String? ?? '',
      th: map['th'] as String? ?? '',
      en: map['en'] as String? ?? '',
    );
  }

  String byLang(String langCode) {
    switch (langCode) {
      case 'th':
        return th.isNotEmpty ? th : lo;
      case 'en':
        return en.isNotEmpty ? en : lo;
      default:
        return lo;
    }
  }

  Map<String, dynamic> toJson() => {'lo': lo, 'th': th, 'en': en};
}

class Product {
  final String id;
  final LocalizedText name;
  final String category;
  final num price;
  final num? originalPrice;
  final bool isSale;
  final LocalizedText saleLabel;
  final bool featured;
  final List<String> images;
  final LocalizedText description;
  final LocalizedText size;
  final LocalizedText material;
  final bool inStock;

  Product({
    required this.id,
    required this.name,
    required this.category,
    required this.price,
    this.originalPrice,
    required this.isSale,
    required this.saleLabel,
    required this.featured,
    required this.images,
    required this.description,
    required this.size,
    required this.material,
    required this.inStock,
  });

  factory Product.fromJson(Map<String, dynamic> json, {String baseUrl = ''}) {
    final rawImages = List<String>.from(json['images'] ?? []);
    final resolvedImages = rawImages
        .map((path) => path.startsWith('./') && baseUrl.isNotEmpty
            ? '$baseUrl/${path.substring(2)}'
            : path)
        .toList();

    return Product(
      id: json['id'] as String,
      name: LocalizedText.fromJson(json['name']),
      category: json['category'] as String,
      price: json['price'] as num,
      originalPrice: json['originalPrice'] as num?,
      isSale: json['isSale'] as bool? ?? false,
      saleLabel: LocalizedText.fromJson(json['saleLabel']),
      featured: json['featured'] as bool? ?? false,
      images: resolvedImages,
      description: LocalizedText.fromJson(json['description']),
      size: LocalizedText.fromJson(json['size']),
      material: LocalizedText.fromJson(json['material']),
      inStock: json['inStock'] as bool? ?? true,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name.toJson(),
        'category': category,
        'price': price,
        'originalPrice': originalPrice,
        'isSale': isSale,
        'saleLabel': saleLabel.toJson(),
        'featured': featured,
        'images': images,
        'description': description.toJson(),
        'size': size.toJson(),
        'material': material.toJson(),
        'inStock': inStock,
      };
}
```
#   h a n d - o f - a r t  
 