from PIL import Image, ImageDraw, ImageFont, ImageOps
from pathlib import Path

stem = "blog-vol22-reservation"
src = Path("image-src/blog")
out = Path("output/blog-vol22")
web = Path("public/images/blog")
navy = "#101D36"
yellow = "#F8D65B"
white = "#FFFFFF"
def font(size):
    return ImageFont.truetype("C:/Windows/Fonts/YuGothB.ttc", size)

cover = Image.new("RGB", (1200, 675), navy)
photo = Image.open(src / f"{stem}-photo.png").convert("RGB")
cover.paste(ImageOps.fit(photo.crop((photo.width*0.45, 0, photo.width, photo.height)), (535, 675)), (665, 0))
d = ImageDraw.Draw(cover)
for x, y in [(70, 133), (366, 133)]:
    d.rounded_rectangle((x, y, x+226, y+145), 13, outline=white, width=4)
    d.line((x+23,y+39,x+203,y+39), fill=white, width=3)
d.text((183, 226), "14:00", font=font(49), fill=white, anchor="mm")
d.text((479, 226), "15:00", font=font(49), fill=yellow, anchor="mm")
d.text((330, 208), "≠", font=font(55), fill=yellow, anchor="mm")
d.text((63, 431), "予約の食い違い", font=font(80), fill=yellow, anchor="lm")
d.rounded_rectangle((980, 594, 1167, 647), 10, fill=navy)
d.text((1073, 622), "※イメージ", font=font(31), fill=white, anchor="mm")

diagram = Image.new("RGB", (1200, 630), "#F5F6F2")
d = ImageDraw.Draw(diagram)
d.text((600, 76), "同じ予約を照合", font=font(65), fill=navy, anchor="mm")
d.rounded_rectangle((49,152,531,448), 32, fill=white, outline=navy, width=5)
d.polygon([(89,445),(140,445),(89,477)], fill=navy)
d.rounded_rectangle((669,152,1151,448), 18, fill=white, outline=navy, width=5)
d.rectangle((674,172,1146,240), fill="#E3EAF4")
d.line((674,240,1147,240), fill=navy, width=4)
for center, label, hour in [(290,"LINEの案内","14:00"),(910,"予約台帳","15:00")]:
    d.text((center,206), label, font=font(51), fill=navy, anchor="mm")
    d.text((center,292), "予約 R-101", font=font(46), fill=navy, anchor="mm")
    d.text((center,377), hour, font=font(85), fill=navy, anchor="mm")
d.text((600,370), "≠", font=font(78), fill=navy, anchor="mm")
d.rounded_rectangle((310,503,890,591), 15, fill=yellow)
d.text((600,550), "変更履歴を確認", font=font(58), fill=navy, anchor="mm")

for name, bitmap in [("eyecatch",cover),("flow",diagram)]:
    bitmap.save(src / f"{stem}-{name}-original.png")
    bitmap.save(web / f"{stem}-{name}.webp", quality=88)
    bitmap.resize((320, round(bitmap.height*320/bitmap.width)), Image.Resampling.LANCZOS).save(out / f"{name}-320.png")
