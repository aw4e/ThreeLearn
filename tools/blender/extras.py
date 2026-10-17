"""
Extra pieces added onto a converted KayKit character, each given the head's box as
(centre x, y, z, half width, depth, height), after the character is scaled.
"""


def bull(build, head):
    """Bull horns on the Barbarian's bear hood, which already gives the face, ears and snout."""
    cx, cy, cz, rx, ry, rz = head
    horn, base = '#f3e9d0', '#c9b48e'
    for x in (-1, 1):
        build.add('cone', base, (cx + x * rx * 0.85, cy, cz + rz * 0.55), (rx * 0.22, rx * 0.22, rz * 0.2), (0, x * 70, 0), bottom=1, top=1, sides=8)
        build.add('cone', horn, (cx + x * rx * 1.15, cy, cz + rz * 0.62), (rx * 0.36, rx * 0.36, rz * 0.62), (0, x * 62, 0), bottom=1, top=0.45, sides=8)
        build.add('cone', horn, (cx + x * rx * 1.62, cy, cz + rz * 1.02), (rx * 0.27, rx * 0.27, rz * 0.75), (0, x * -8, 0), bottom=1, top=0, sides=8)
