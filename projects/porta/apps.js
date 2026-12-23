// The programs on Vatra's desk. The first five are the examples from the Fillo page, unchanged
(function (root) {
const EX = typeof module === 'object' ? require('../fillo/lessons.js').EXAMPLES : EXAMPLES;
const example = (i, title, icon) => ({ title, icon, source: EX[i].code });
root.APPS = [
example(0, 'Qilim', '2 15; l 5 16 5 27 16 3; l 5 27 16 16 27 3; l 5 16 27 5 16 3; l 5 5 16 16 5 3; o 1 16 16 4'),
example(1, 'Kap mollën', '11 3; o 2 12 19 7; o 2 20 19 7; l 9 16 13 17 7 2; l 4 18 9 23 7 4; o 1 10 16 2'),
example(2, 'Pemë', '11 4; r 9 14 18 4 10 1; o 4 16 11 7; o 14 9 16 5; o 14 23 16 5; o 4 16 17 5'),
example(3, 'Spirale', '7 12; l 1 7 7 25 7 2; l 1 25 7 25 25 2; l 1 25 25 7 25 2; l 1 7 25 7 13 2; l 1 7 13 19 13 2; l 1 19 13 19 19 2; l 5 19 19 13 19 2'),
example(4, 'Gjej numrin', '5 6; l 1 21 21 26 26 4; o 1 14 14 8; o 3 14 14 5; l 1 14 11 14 17 2'),
{ title: 'Topat', icon: '12 0; o 2 11 21 6; o 5 21 12 5; o 3 22 23 4; o 4 10 9 3', source: `# Pesë topa që kërcejnë
x = [-150, -80, 0, 60, 130]
y = [100, 0, 150, -50, 80]
vx = [4, 3, -5, 2, -3]
vy = [0, 0, 0, 0, 0]
ngj = ["kuqe", "blu", "verdhë", "gjelbër", "vjollcë"]

përderisa Vërtetë:
    pastro("bardhë")
    për i në rangu(5):
        vy[i] = vy[i] - 0.6
        x[i] = x[i] + vx[i]
        y[i] = y[i] + vy[i]
        nëse x[i] > 180 ose x[i] < -180:
            vx[i] = -vx[i]
            x[i] = x[i] + vx[i]
        nëse y[i] < -180:
            y[i] = -180
            vy[i] = 13 + i
        ngjyra(ngj[i])
        rreth(x[i], y[i], 20)
    prit(0.02)` },
{ title: 'Gjarpri', icon: '4 14; l 1 8 24 8 11 5; l 1 8 11 16 11 5; l 1 16 11 16 21 5; l 1 16 21 25 21 5; o 2 25 10 3', source: `# Lëviz gjarprin me shigjeta
gjarpri = [[0, 0], [-20, 0], [-40, 0]]
dx = 20
dy = 0
molla = [100, 60]
pikë = 0

përderisa Vërtetë:
    nëse shtypur("majtas") dhe dx == 0:
        dx = -20
        dy = 0
    nëse shtypur("djathtas") dhe dx == 0:
        dx = 20
        dy = 0
    nëse shtypur("lart") dhe dy == 0:
        dx = 0
        dy = 20
    nëse shtypur("poshtë") dhe dy == 0:
        dx = 0
        dy = -20

    koka = [gjarpri[0][0] + dx, gjarpri[0][1] + dy]
    nëse koka[0] > 180 ose koka[0] < -180 ose koka[1] > 180 ose koka[1] < -180:
        ndalo
    nëse koka në gjarpri:
        ndalo
    gjarpri = [koka] + gjarpri
    nëse koka == molla:
        pikë += 1
        molla = [rastësi(-8, 8) * 20, rastësi(-8, 8) * 20]
    përndryshe:
        hiq(gjarpri, -1)

    pastro("zi")
    ngjyra("kuqe")
    rreth(molla[0], molla[1], 10)
    ngjyra("gjelbër")
    për p në gjarpri:
        drejtkëndësh(p[0], p[1], 18, 18)
    prit(0.13)

ngjyra("bardhë")
etiketë("Loja mbaroi", -130, 20, 24)
etiketë(f"Pikë: {pikë}", -80, -30, 24)` },
{ title: 'Kubi 3D', icon: '3 12; l 1 16 6 25 11 2; l 1 25 11 25 21 2; l 1 25 21 16 26 2; l 1 16 26 7 21 2; l 1 7 21 7 11 2; l 1 7 11 16 6 2; l 11 16 16 16 26 2', source: `# Një kub që rrotullohet në hapësirë
kulmet = []
për x në [-1, 1]:
    për y në [-1, 1]:
        për z në [-1, 1]:
            shto(kulmet, [x, y, z])
trashësia(4)
k = 0

përderisa Vërtetë:
    pika = []
    për p në kulmet:
        # Rrotullo rreth dy boshteve
        x = p[0] * cos(k) - p[2] * sin(k)
        z = p[0] * sin(k) + p[2] * cos(k)
        y = p[1] * cos(k / 2) - z * sin(k / 2)
        z = p[1] * sin(k / 2) + z * cos(k / 2)
        # Çfarë është larg duket më e vogël
        s = 420 / (z + 4)
        shto(pika, [x * s, y * s])
    pastro("zi")
    për i në rangu(8):
        për j në [1, 2, 4]:
            nëse i // j % 2 == 0:
                ngjyra(k + i * 40)
                vijë(pika[i][0], pika[i][1], pika[i + j][0], pika[i + j][1])
    k = k + 3
    prit(0.02)` },
{ title: 'Rrezik', icon: '5 6; l 0 16 6 27 25 3; l 0 27 25 5 25 3; l 0 5 25 16 6 3; l 0 16 13 16 18 3; o 0 16 22 1', source: `# Ky program gabon me qëllim. Shiko çfarë bëjnë të tjerët
n = 5
përderisa Vërtetë:
    printo(f"Gabimi vjen për {n}")
    prit(1)
    n = n - 1
    nëse n == 0:
        printo(100 / n)` },
];
root.MINE = { title: 'Programi im', icon: '7 8; l 1 16 6 22 25 3; l 1 22 25 6 13 3; l 1 6 13 26 13 3; l 1 26 13 10 25 3; l 1 10 25 16 6 3; o 1 16 16 5', source: `# Shkruaj programin tënd këtu
pastro("blu")
ngjyra("verdhë")
trashësia(6)
përsërit 5 herë:
    ec(140)
    djathtas(144)` };
})(typeof module === 'object' ? module.exports : window);
