"""
Extra pieces added onto a converted KayKit character, each given the head's box as
(centre x, y, z, half width, depth, height), after the character is scaled.
"""


def bull(build, head):
    cx, cy, cz, rx, ry, rz = head
    horn, cream, dark, coat = '#f3e9d0', '#e9c79a', '#5a2c18', '#8a4524'
    front = cy - ry
    build.add('sphere', coat, (cx, front - ry * 0.12, cz - rz * 0.3), (rx * 0.62, ry * 0.7, rz * 0.5))
    build.add('sphere', cream, (cx, front - ry * 0.5, cz - rz * 0.38), (rx * 0.44, ry * 0.42, rz * 0.34))
    for x in (-1, 1):
        build.add('sphere', dark, (cx + x * rx * 0.2, front - ry * 0.9, cz - rz * 0.3), (rx * 0.09, ry * 0.08, rz * 0.1), detail=1)
        build.add('cone', horn, (cx + x * rx * 1.0, cy, cz + rz * 0.62), (rx * 0.4, rx * 0.4, rz * 0.7), (0, x * 62, 0), bottom=1, top=0.45, sides=7)
        build.add('cone', horn, (cx + x * rx * 1.55, cy, cz + rz * 1.05), (rx * 0.3, rx * 0.3, rz * 0.8), (0, x * -8, 0), bottom=1, top=0, sides=7)
        build.add('sphere', coat, (cx + x * rx * 1.05, cy + ry * 0.2, cz + rz * 0.25), (rx * 0.32, ry * 0.12, rz * 0.2), (0, x * 28, 0))
    build.add('torus', '#f2c14e', (cx, front - ry * 0.8, cz - rz * 0.52), (rx * 0.16, rx * 0.16, rx * 0.16), (90, 0, 0), tube=0.3, steps=14)
