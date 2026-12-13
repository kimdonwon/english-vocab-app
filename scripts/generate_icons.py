from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"

BLUE_TOP = (37, 99, 235, 255)      # #2563EB
BLUE_BOT = (29, 78, 216, 255)      # #1D4ED8
WHITE = (255, 255, 255, 255)
SOFT_BLUE = (219, 234, 254, 255)   # #DBEAFE
TRANSPARENT = (0, 0, 0, 0)

SIZE = 1024
SCALE = 4
SS = SIZE * SCALE  # 4096x4096 supersampling for smooth anti-aliasing


def make_gradient_bg() -> Image.Image:
    bg = Image.new("RGBA", (SIZE, SIZE), BLUE_TOP)
    draw = ImageDraw.Draw(bg)
    for y in range(SIZE):
        t = y / (SIZE - 1)
        r = int(BLUE_TOP[0] * (1 - t) + BLUE_BOT[0] * t)
        g = int(BLUE_TOP[1] * (1 - t) + BLUE_BOT[1] * t)
        b = int(BLUE_TOP[2] * (1 - t) + BLUE_BOT[2] * t)
        draw.line([(0, y), (SIZE, y)], fill=(r, g, b, 255))
    return bg


def draw_v_symbol(draw: ImageDraw.ImageDraw, cx: float, cy: float, w: float, h: float, thickness: float, color: tuple):
    """기하학적이고 깔끔한 V 모노그램을 그린다."""
    top_y = cy - h * 0.5
    bot_y = cy + h * 0.5
    left_x = cx - w * 0.5
    right_x = cx + w * 0.5

    # 굵은 V자 좌/우 획 (둥근 끝처리 효과를 위해 원형 캡 추가)
    left_pts = [
        (left_x, top_y),
        (left_x + thickness, top_y),
        (cx + thickness * 0.42, bot_y),
        (cx - thickness * 0.42, bot_y),
    ]
    right_pts = [
        (right_x - thickness, top_y),
        (right_x, top_y),
        (cx + thickness * 0.42, bot_y),
        (cx - thickness * 0.42, bot_y),
    ]
    draw.polygon(left_pts, fill=color)
    draw.polygon(right_pts, fill=color)


def draw_card_monogram(
    card_color: tuple,
    v_color: tuple,
    back_card_color: tuple | None,
    scale_factor: float = 1.0,
) -> Image.Image:
    canvas = Image.new("RGBA", (SS, SS), TRANSPARENT)
    draw = ImageDraw.Draw(canvas)

    cx = SS / 2
    cy = SS / 2

    card_w = 500 * SCALE * scale_factor
    card_h = 620 * SCALE * scale_factor
    card_r = 68 * SCALE * scale_factor

    # 뒤쪽 보조 카드(살짝 오른쪽 아래 오프셋)로 플래시카드 느낌 강조
    if back_card_color is not None:
        off_x = 34 * SCALE * scale_factor
        off_y = 34 * SCALE * scale_factor
        bx0 = cx - card_w / 2 + off_x
        by0 = cy - card_h / 2 + off_y
        bx1 = cx + card_w / 2 + off_x
        by1 = cy + card_h / 2 + off_y
        draw.rounded_rectangle([bx0, by0, bx1, by1], radius=card_r, fill=back_card_color)

    # 메인 앞 카드
    x0 = cx - card_w / 2
    y0 = cy - card_h / 2
    x1 = cx + card_w / 2
    y1 = cy + card_h / 2
    draw.rounded_rectangle([x0, y0, x1, y1], radius=card_r, fill=card_color)

    # 중앙 V 심볼
    v_w = 240 * SCALE * scale_factor
    v_h = 250 * SCALE * scale_factor
    v_t = 54 * SCALE * scale_factor
    draw_v_symbol(draw, cx, cy + 6 * SCALE * scale_factor, v_w, v_h, v_t, v_color)

    return canvas.resize((SIZE, SIZE), Image.Resampling.LANCZOS)


def main() -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)

    bg = make_gradient_bg()
    bg.save(ASSETS / "android-icon-background.png")

    # Adaptive icon foreground (안전 영역 66% 안에 맞춰 0.88 스케일)
    fg = draw_card_monogram(WHITE, BLUE_TOP, SOFT_BLUE, scale_factor=0.88)
    fg.save(ASSETS / "android-icon-foreground.png")

    # Full icon.png (배경 + 카드)
    full_fg = draw_card_monogram(WHITE, BLUE_TOP, SOFT_BLUE, scale_factor=1.0)
    icon = Image.alpha_composite(bg, full_fg)
    icon.save(ASSETS / "icon.png")

    # Monochrome icon (투명 배경 위 흰색 카드 + 투명 V)
    mono = draw_card_monogram(WHITE, TRANSPARENT, None, scale_factor=0.88)
    mono.save(ASSETS / "android-icon-monochrome.png")

    # Splash icon (라이트 스플래시 배경 위 블루 카드 + 흰색 V)
    splash = draw_card_monogram(BLUE_TOP, WHITE, SOFT_BLUE, scale_factor=0.72)
    splash.save(ASSETS / "splash-icon.png")

    # Favicon (48x48)
    favicon = icon.resize((48, 48), Image.Resampling.LANCZOS)
    favicon.save(ASSETS / "favicon.png")

    print("아이콘 에셋 생성 완료:", ASSETS)


if __name__ == "__main__":
    main()
