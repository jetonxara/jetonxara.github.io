// Vatra, part 3: drawing, wallpapers, the desktop, the windows, the start menu, the mouse and the keyboard
(function (root) {
root.VATRA_DESK = `
# ==================== Vizatimi ====================
# Vatra i jep porosi pjesës grafike: vendos numrat, pastaj porosinë
GJE = 960
LAE = 600
TE_E = 0
TH = 0
SFONDI = 0
MADH = 1
C_SF = 0
C_FU = 0
C_TI = 0
C_TE = 0
C_ZB = 0
C_VI = 0
C_TH = 0
F12 = 48
F13 = 52
FB13 = 53
FB15 = 61
MONO = 58
BARI = 46

funksioni porosi(k):
    kujtesa[G_POR] = k
    kujtesa[G_R] = 0
    kujtesa[G_A] = 256

funksioni vere(x, y, w, h):
    kujtesa[G_X] = x
    kujtesa[G_Y] = y
    kujtesa[G_W] = w
    kujtesa[G_H] = h

funksioni te(f):
    kujtesa[G_TE] = f

funksioni drejt(x, y, w, h, c):
    vere(x, y, w, h)
    kujtesa[G_C] = c
    porosi(2)

funksioni rrumb(x, y, w, h, c):
    kujtesa[G_R] = 7
    drejt(x, y, w, h, c)

# Mbulon me një ngjyrë pak të tejdukshme
funksioni hije(x, y, w, h, c):
    kujtesa[G_A] = 30
    kujtesa[G_R] = 7
    drejt(x, y, w, h, c)

funksioni shkruaj_n(x, y, a, n, c):
    kujtesa[G_X] = x
    kujtesa[G_Y] = y
    kujtesa[G_NGA] = a
    kujtesa[G_N] = n
    kujtesa[G_C] = c
    porosi(7)

funksioni shkruaj(x, y, t, c, f):
    kujtesa[G_FONT] = f
    shkruaj_n(x, y, t + 1, gjat(t), c)
    kthe kujtesa[G_PER]

funksioni shkruaj_tb(x, y, c, f):
    kujtesa[G_FONT] = f
    shkruaj_n(x, y, TB, TG, c)
    kthe kujtesa[G_PER]

funksioni gjeresia(a, n, f):
    kujtesa[G_NGA] = a
    kujtesa[G_N] = n
    kujtesa[G_FONT] = f
    porosi(8)
    kthe kujtesa[G_PER]

funksioni mes(x, y, t, c, f):
    shkruaj(x - djat(gjeresia(t + 1, gjat(t), f), 1), y, t, c, f)

funksioni tb_djathtas(x, y, c, f):
    shkruaj_tb(x - gjeresia(TB, TG, f), y, c, f)

funksioni rreth_p(x, y, r, c):
    kujtesa[G_X] = majt(x, 3)
    kujtesa[G_Y] = majt(y, 3)
    kujtesa[G_R] = majt(r, 3)
    kujtesa[G_C] = c
    porosi(5)

# G_R mban trashësinë, me tetë hapa për çdo pikë
funksioni vije_p(x, y, a, b, c):
    vere(majt(x, 3), majt(y, 3), majt(a, 3), majt(b, 3))
    kujtesa[G_C] = c
    porosi(6)

funksioni korniza(x, y, w, h, c):
    vere(x, y, w, h)
    kujtesa[G_C] = c
    kujtesa[G_N] = 1
    porosi(12)

funksioni pamje_e_re(f, w, h, c):
    te(f)
    kujtesa[G_W] = w
    kujtesa[G_H] = h
    kujtesa[G_C] = c
    porosi(1)

funksioni nga_pamja(f, w, h):
    kujtesa[G_NGA] = f
    kujtesa[G_N] = 0
    kujtesa[G_SY] = 0
    kujtesa[G_SW] = w
    kujtesa[G_SH] = h

funksioni kopjo_pamjen(f, w, h):
    nga_pamja(f, w, h)
    vere(0, 0, w, h)
    porosi(9)

funksioni si(d):
    d = mbetje(d, 360)
    s = 1
    nëse d > 179:
        d = d - 180
        s = -1
    nëse d > 90:
        d = 180 - d
    kthe kujtesa[SIN_T + d] * s

funksioni tema():
    nëse TE_E:
        C_SF = xERR_SF
        C_FU = xERR_FU
        C_TI = xERR_TI
        C_TE = xERR_TE
        C_ZB = xERR_ZB
        C_VI = xERR_VI
    përndryshe:
        C_SF = xCEL_SF
        C_FU = xCEL_FU
        C_TI = xCEL_TI
        C_TE = xCEL_TE
        C_ZB = xCEL_ZB
        C_VI = xCEL_VI
    C_TH = kujtesa[THEKSET + TH]

# Një ikonë ka 16 fjalë: dy ngjyrat e pllakës dhe deri në shtatë forma në një rrjetë 32 me 32
funksioni ikona(x, y, s, a):
    w = kujtesa[a]
    vere(x, y, s, s)
    kujtesa[G_R] = djat(s * 7, 5)
    kujtesa[G_C] = kujtesa[NGJYRAT_I + bdhe(w, 15)]
    kujtesa[G_C2] = kujtesa[NGJYRAT_I + bdhe(djat(w, 4), 15)]
    porosi(3)
    përsërit 7 herë:
        w = kujtesa[a + 1]
        v = kujtesa[a + 2]
        a = a + 2
        t = djat(w, 14)
        nëse t == 0:
            kthe
        kujtesa[G_C] = kujtesa[NGJYRAT_I + bdhe(djat(w, 10), 15)]
        p = bdhe(djat(w, 5), 31) * s
        q = bdhe(w, 31) * s
        b = bdhe(djat(v, 10), 31) * s
        c = bdhe(djat(v, 5), 31) * s
        d = bdhe(v, 31) * s
        nëse t == 2:
            z = x + djat(p + 16, 5)
            k = y + djat(q + 16, 5)
            vere(z, k, x + djat(p + b + 16, 5) - z, y + djat(q + c + 16, 5) - k)
            kujtesa[G_R] = djat(d, 5)
            porosi(2)
        përndryshe:
            kujtesa[G_X] = majt(x, 3) + djat(p, 2)
            kujtesa[G_Y] = majt(y, 3) + djat(q, 2)
            nëse t == 1:
                kujtesa[G_R] = djat(b, 2)
                porosi(5)
            përndryshe:
                kujtesa[G_W] = majt(x, 3) + djat(b, 2)
                kujtesa[G_H] = majt(y, 3) + djat(c, 2)
                kujtesa[G_R] = djat(d, 3)
                porosi(6)

# Flaka: shenja e Vatrës
funksioni flaka(x, y, s):
    f = 0
    përsërit 3 herë:
        c = kujtesa[FLAKA_N + f]
        r = kujtesa[FLAKA_R + f] * s
        z = kujtesa[FLAKA_L + f] * s
        kujtesa[G_X] = majt(x, 3)
        kujtesa[G_Y] = majt(y, 3) - djat(r, 1)
        kujtesa[G_R] = djat(r, 1)
        kujtesa[G_C] = c
        porosi(5)
        # Maja e flakës
        k = djat(r, 1)
        vere(majt(x, 3) - k + djat(k, 4), majt(y, 3) - k - djat(k, 2), majt(x, 3) + k - djat(k, 4), majt(y, 3) - k - djat(k, 2))
        kujtesa[G_N] = majt(x, 3) + djat(k, 3)
        kujtesa[G_SY] = majt(y, 3) - djat(z, 1)
        porosi(13)
        f = f + 1

# ==================== Sfondet ====================
FARA = 7

funksioni fat(n):
    FARA = FARA * 25173 + 13849
    kthe lart(FARA, n)

funksioni kurriz(w, h, b, amp, ph):
    p = -1
    x = 0
    c = kujtesa[G_C]
    përderisa x < w + 3:
        u = pjeso(x * 48, w) * 20 + pjeso(mbetja * 20, w)
        n = si(djat(u, 1) + ph)
        nëse n < 0:
            n = -n
        t = 255 - n
        n = si(u + djat(u, 2) + ph + ph)
        nëse n < 0:
            n = -n
        t = t + djat(255 - n, 1)
        n = si(u * 3 + ph)
        nëse n < 0:
            n = -n
        t = t + djat(n, 3)
        y = b - lart(amp, majt(t, 7))
        nëse p >= 0:
            kujtesa[G_R] = 24
            vije_p(x - 2, p, x, y, c)
        drejt(x, y, 2, h - y, c)
        p = y
        x = x + 2

funksioni bjerr(w, h, c, d):
    vere(0, 0, w, h)
    kujtesa[G_C] = c
    kujtesa[G_C2] = d
    porosi(3)

funksioni dielli(x, y, r, c):
    përsërit 3 herë:
        kujtesa[G_A] = 26
        rreth_p(x, y, r * 2, c)
        r = r - djat(r, 2)
    rreth_p(x, y, djat(r * 9, 2), c)

funksioni nje_kurriz(w, h, k, c, ph):
    kujtesa[G_C] = c
    kurriz(w, h, djat(h * k, 5), djat(h, 2), ph)

funksioni sfondi(k, w, h):
    FARA = 7
    nëse k == 0:
        bjerr(w, h - djat(h, 3), x2A2358, xF6895C)
        dielli(djat(w * 21, 5), djat(h * 17, 5), pjeso(h, 11), xFFD98A)
        nje_kurriz(w, h, 26, x7C4A7A, 20)
        nje_kurriz(w, h, 28, x573463, 95)
        nje_kurriz(w, h, 31, x35214B, 160)
        kthe nje_kurriz(w, h, 34, x1C1430, 240)
    nëse k == 1:
        m = djat(h * 19, 5)
        bjerr(w, m, x7CC4EA, xFFF0D2)
        dielli(djat(w * 10, 5), djat(h * 13, 5), pjeso(h, 13), xFFFBEA)
        kujtesa[G_C] = x7FA9B8
        kurriz(w, m, m + 2, djat(h, 4), 200)
        vere(0, m, w, h - m)
        kujtesa[G_C] = x3AA0C4
        kujtesa[G_C2] = x0A3A5E
        porosi(3)
        i = 0
        përderisa i < h - m:
            z = djat(w, 4) + fat(djat(w, 3) + 1)
            kujtesa[G_A] = 110
            kujtesa[G_R] = 1
            drejt(djat(w * 10, 5) - djat(z, 1) + fat(17) - 8, m + 3 + i, z, 2, xFFF6DC)
            i = i + 5 + djat(i, 4)
        kujtesa[G_C] = x23323C
        kthe kurriz(w, h, h + djat(h, 4), djat(h, 2), 60)
    nëse k == 2:
        bjerr(w, h, x070B1A, x25365C)
        përsërit 150 herë:
            kujtesa[G_A] = 60 + fat(190)
            kujtesa[G_X] = fat(w) * 8
            kujtesa[G_Y] = fat(djat(h * 3, 2)) * 8
            kujtesa[G_R] = 4 + fat(6)
            kujtesa[G_C] = -1
            porosi(5)
        dielli(djat(w * 24, 5), djat(h, 2), pjeso(h, 18), xF3EBD3)
        nje_kurriz(w, h, 28, x1C2A4A, 40)
        nje_kurriz(w, h, 32, x111A33, 130)
        kthe nje_kurriz(w, h, 35, x080D1C, 250)
    # Qilimi
    drejt(0, 0, w, h, x8C1D2F)
    s = djat(h, 3) * 2
    y = 0
    r = 0
    përderisa y < h + s:
        x = 0
        nëse bdhe(r, 1):
            x = djat(s, 1)
        i = 0
        përderisa x < w + s:
            romb(x, y, djat(s * 15, 5), x5E1022)
            romb(x, y, djat(s * 13, 5), kujtesa[QILIM_N + bdhe(i + r, 3)])
            romb(x, y, djat(s * 9, 5), x241420)
            romb(x, y, djat(s * 6, 5), xE9B44C)
            romb(x, y, djat(s * 3, 5), x8C1D2F)
            x = x + s
            i = i + 1
        y = y + djat(s, 1)
        r = r + 1

funksioni romb(x, y, r, c):
    përsërit 2 herë:
        vere(majt(x - r, 3), majt(y, 3), majt(x + r, 3), majt(y, 3))
        nëse r < 0:
            kujtesa[G_X] = majt(x + r, 3)
            kujtesa[G_W] = majt(x - r, 3)
        kujtesa[G_N] = majt(x, 3)
        kujtesa[G_SY] = majt(y + r, 3)
        kujtesa[G_C] = c
        porosi(13)
        r = -r

# ==================== Tavolina ====================
# Fletët: 0 ekrani, 1 sfondi, 2 sfondi me ikonat, 3 gjithçka pa miun, 4 deri 14 dritaret, 15 rripi poshtë, 16 deri 20 fletët e programeve
MX = 0
MY = 0
MB = 0
TERHIQ = 0
RRIT = 0
KAPUR = 0
TX = 0
TY = 0
Z = -1
MENU = 0
MK = hapesire(20)
MZ = hapesire(40)
MZN = 0
TAV = 1
DOK = hapesire(24)
DN = 0
DP = 44
DX = 0
LEVIZI = 0
MESAZHI = 0

funksioni pergatit_ekranin():
    GJE = kujtesa[GJERESITE + MADH]
    LAE = kujtesa[LARTESITE + MADH]
    për i në rangu(4):
        pamje_e_re(i, GJE, LAE, 0)
    te(1)
    sfondi(SFONDI, GJE, LAE)
    TAV = 1
    NDRYSHOI = 1

funksioni skedari(i):
    kthe DREJ + majt(i, 5)

# Vendi i ikonës së një skedari në tavolinë
funksioni ne_tavoline(i):
    r = pjeso(LAE - BARI - 8, 86)
    TX8 = 8 + pjeso(i, r) * 88
    TY8 = 10 + mbetja * 86

TX8 = 0
TY8 = 0

funksioni emri_i_ikones(x, y, t):
    nëse SFONDI == 3:
        w = gjeresia(t + 1, gjat(t), F12) + 12
        kujtesa[G_A] = 190
        rrumb(x - djat(w, 1), y - 13, w, 19, x17131D)
    kujtesa[G_A] = 150
    mes(x + 1, y + 1, t, 0, F12)
    mes(x, y, t, -1, F12)

funksioni vizato_tavolinen():
    TAV = 0
    te(2)
    kopjo_pamjen(1, GJE, LAE)
    për i në rangu(SA):
        ne_tavoline(i)
        ikona(TX8 + 20, TY8 + 6, 48, skedari(i) + 16)
        emri_i_ikones(TX8 + 44, TY8 + 70, skedari(i) + 2)
    # Rripi poshtë është si xham i zbardhur mbi sfondin. Bëhet një herë dhe ruhet
    pamje_e_re(15, GJE, BARI, 0)
    nga_pamja(1, GJE, BARI)
    kujtesa[G_SY] = LAE - BARI
    vere(0, 0, GJE, BARI)
    porosi(9)
    vere(0, 0, GJE, BARI)
    kujtesa[G_N] = 14
    porosi(14)
    kujtesa[G_A] = 200
    drejt(0, 0, GJE, BARI, x17131D)
    kujtesa[G_A] = 40
    drejt(0, 0, GJE, 1, -1)

# Vizaton një dritare në fletën e saj
funksioni perditeso(p):
    f = kujtesa[p + 61]
    kujtesa[p + 61] = 0
    te(4 + kujtesa[p + 126])
    w = kujtesa[p + 14]
    h = kujtesa[p + 15]
    nëse f > 1:
        a = p == AKTIV
        c = C_ZB
        nëse a:
            c = C_TE
        drejt(0, 0, w, 32, C_TI)
        ikona(9, 7, 18, kujtesa[p + 124])
        shkruaj(35, 21, kujtesa[p + 17], c, FB13)
        kujtesa[G_R] = 11
        vije_p(w - 20, 12, w - 12, 20, c)
        kujtesa[G_R] = 11
        vije_p(w - 12, 12, w - 20, 20, c)
        kujtesa[G_R] = 2
        korniza(w - 47, 12, 9, 9, c)
        drejt(w - 74, 16, 9, 1, c)
    nëse kujtesa[p + 62]:
        kthe thirr(kujtesa[A_VIZATO + kujtesa[p + 62]], p, w, h)
    nga_pamja(16 + kujtesa[p + 126], kujtesa[p + 115], kujtesa[p + 116])
    vere(0, 32, w, h)
    porosi(9)

funksioni dritarja(p):
    x = kujtesa[p + 60]
    y = kujtesa[p + 13]
    w = kujtesa[p + 14]
    h = kujtesa[p + 15] + 32
    vere(x, y + 5, w, h)
    kujtesa[G_C] = 0
    kujtesa[G_R] = 10
    kujtesa[G_A] = 60
    kujtesa[G_N] = 16
    nëse p == AKTIV:
        kujtesa[G_A] = 110
        kujtesa[G_N] = 28
    porosi(4)
    nga_pamja(4 + kujtesa[p + 126], w, h)
    vere(x, y, w, h)
    kujtesa[G_R] = 10
    porosi(9)
    kujtesa[G_R] = 10
    kujtesa[G_A] = 170
    korniza(x, y, w, h, C_VI)

funksioni dy_shifra(n):
    vendos(48 + pjeso(n, 10))
    vendos(48 + mbetja)

# Në doke janë gjashtë programet e Vatrës dhe programet e tua që janë hapur
funksioni llogarit_doken():
    DN = 6
    për i në rangu(6):
        kujtesa[DOK + i] = i + 1
    për i në rangu(SA_PROG):
        p = PROG + majt(i, 7)
        nëse kujtesa[p]:
            kujtesa[DOK + DN] = p
            DN = DN + 1
    DP = 44
    nëse GJE < 700:
        DP = 37
    DX = djat(GJE - DN * DP, 1)

funksioni proces(id):
    kthe PROG + majt(4 + id, 7)

funksioni rripi():
    y = LAE - BARI
    nga_pamja(15, GJE, BARI)
    vere(0, y, GJE, BARI)
    porosi(9)
    # Butoni i menysë
    nëse MENU ose Z == 300:
        hije(6, y + 5, 88, 36, -1)
    flaka(25, y + 33, 5)
    nëse GJE > 700:
        shkruaj(41, y + 28, "Vatra", -1, FB15)
    llogarit_doken()
    për i në rangu(DN):
        k = kujtesa[DOK + i]
        x = DX + i * DP
        a = k
        nëse k < 7 dhe k > 0:
            a = proces(k)
            j = kujtesa[IKONAT + k]
        përndryshe:
            j = kujtesa[k + 124]
        nëse Z == 301 + i ose a == AKTIV dhe kujtesa[a]:
            hije(x, y + 4, DP, 38, -1)
        ikona(x + djat(DP - 28, 1), y + 7, 28, j)
        nëse kujtesa[a]:
            w = 6
            nëse a == AKTIV:
                w = 16
            kujtesa[G_R] = 1
            drejt(x + djat(DP - w, 1), y + 38, w, 3, C_TH)
    # Ora dhe data
    TG = 0
    dy_shifra(pjeso(kujtesa[MINUTAT], 60))
    vendos(58)
    dy_shifra(pjeso(mbetje(kujtesa[MINUTAT], 60), 1))
    x = GJE - 14
    nëse GJE < 700:
        tb_djathtas(x, y + 28, -1, FB15)
    përndryshe:
        tb_djathtas(x, y + 20, -1, FB13)
        TG = 0
        vendos_plote(bdhe(kujtesa[DITA], 31))
        vendos(32)
        vendos_t(kujtesa[MUAJT + bdhe(djat(kujtesa[DITA], 5), 15)])
        tb_djathtas(x, y + 36, xC9C2D4, F12)
    nëse Z > 300 dhe Z < 301 + DN:
        k = kujtesa[DOK + Z - 301]
        nëse k > 0 dhe k < 7:
            t = kujtesa[TITUJT + k]
        përndryshe:
            t = kujtesa[k + 17]
        w = gjeresia(t + 1, gjat(t), F12) + 20
        x = DX + (Z - 301) * DP + djat(DP, 1)
        rrumb(x - djat(w, 1), y - 32, w, 25, x17131D)
        mes(x, y - 15, t, -1, F12)

# ==================== Menyja ====================
funksioni me_shkronja_te_vogla(k):
    kthe ulet(k)

# A gjendet teksti i kërkuar diku në titull?
funksioni perputhet(t):
    n = gjat(t)
    m = gjat(MK)
    i = 0
    përderisa i + m <= n:
        j = 0
        përderisa j < m dhe ulet(kujtesa[t + 1 + i + j]) == ulet(kujtesa[MK + 1 + j]):
            j = j + 1
        nëse j == m:
            kthe 1
        i = i + 1
    kthe 0

funksioni kerko():
    MZN = 0
    për i në rangu(1, 7):
        nëse perputhet(kujtesa[TITUJT + i]):
            kujtesa[MZ + MZN] = -i
            MZN = MZN + 1
    për i në rangu(SA):
        nëse perputhet(skedari(i) + 2):
            kujtesa[MZ + MZN] = i
            MZN = MZN + 1

funksioni hap_menyne(m):
    MENU = m
    NDRYSHOI = 1
    kujtesa[MK] = 8192
    kerko()

M_W = 420
M_H = 480
M_Y = 0

funksioni menyja():
    M_H = 480
    nëse M_H > LAE - BARI - 16:
        M_H = LAE - BARI - 16
    M_Y = LAE - BARI - 8 - M_H
    vere(8, M_Y + 6, M_W, M_H)
    kujtesa[G_C] = 0
    kujtesa[G_R] = 14
    kujtesa[G_A] = 120
    kujtesa[G_N] = 30
    porosi(4)
    vere(10, M_Y + 2, M_W - 4, M_H - 4)
    kujtesa[G_N] = 18
    porosi(14)
    kujtesa[G_A] = 215
    kujtesa[G_R] = 14
    drejt(8, M_Y, M_W, M_H, x1D1824)
    kujtesa[G_R] = 14
    kujtesa[G_A] = 60
    korniza(8, M_Y, M_W, M_H, -1)
    hije(24, M_Y + 16, M_W - 32, 34, -1)
    n = gjat(MK)
    nëse n:
        w = shkruaj(36, M_Y + 38, MK, -1, FB13)
    përndryshe:
        w = 0
        shkruaj(40, M_Y + 38, "Shkruaj për të kërkuar", xA79FB3, F13)
    drejt(37 + w, M_Y + 25, 1, 17, C_TH)
    për i në rangu(MZN):
        x = 22 + mbetje(i, 5) * 79
        y = M_Y + 60 + pjeso(i, 5) * 84
        nëse y + 80 < M_Y + M_H:
            nëse Z == 200 + i:
                hije(x, y, 76, 82, -1)
            k = kujtesa[MZ + i]
            nëse k < 0:
                a = kujtesa[IKONAT - k]
                t = kujtesa[TITUJT - k]
            përndryshe:
                a = skedari(k) + 16
                t = skedari(k) + 2
            ikona(x + 16, y + 8, 44, a)
            mes(x + 38, y + 70, t, -1, F12)
    nëse MZN == 0:
        shkruaj(36, M_Y + 84, "Nuk u gjet asgjë", xA79FB3, F13)

funksioni zgjidh_menyne(i):
    k = kujtesa[MZ + i]
    hap_menyne(0)
    nëse k < 0:
        kthe hap_vete(-k)
    hap(k, 0)

# ==================== Dritaret ====================
funksioni pista(p):
    kujtesa[p + 61] = 3
    NDRYSHOI = 1

funksioni ngrije(p):
    j = 0
    për i në rangu(HAPUR):
        nëse kujtesa[RADHA + i] != p:
            kujtesa[RADHA + j] = kujtesa[RADHA + i]
            j = j + 1
    kujtesa[RADHA + j] = p
    HAPUR = j + 1
    kujtesa[p + 63] = 0
    nëse p != AKTIV:
        nëse AKTIV:
            pista(AKTIV)
        AKTIV = p
        pista(p)
    NDRYSHOI = 1

funksioni aktivizo_lart():
    AKTIV = 0
    i = HAPUR
    përderisa i dhe AKTIV == 0:
        i = i - 1
        p = kujtesa[RADHA + i]
        nëse kujtesa[p + 63] == 0:
            AKTIV = p
            pista(p)
    NDRYSHOI = 1

funksioni mbyll(p):
    kujtesa[p] = 0
    j = 0
    për i në rangu(HAPUR):
        nëse kujtesa[RADHA + i] != p:
            kujtesa[RADHA + j] = kujtesa[RADHA + i]
            j = j + 1
    HAPUR = j
    aktivizo_lart()

funksioni permasat(p, w, h):
    m = LAE - BARI - 40
    nëse h > m:
        h = m
    nëse w > GJE:
        w = GJE
    kujtesa[p + 14] = w
    kujtesa[p + 15] = h
    pamje_e_re(4 + kujtesa[p + 126], w, h + 32, C_SF)
    pista(p)

funksioni vendose(p, x, y):
    m = 70 - kujtesa[p + 14]
    nëse x < m:
        x = m
    nëse x > GJE - 70:
        x = GJE - 70
    nëse y > LAE - BARI - 32:
        y = LAE - BARI - 32
    nëse y < 0:
        y = 0
    kujtesa[p + 60] = x
    kujtesa[p + 13] = y
    NDRYSHOI = 1

# Vend i ri, çdo herë pak më poshtë e më djathtas
funksioni vend_i_ri(p):
    w = kujtesa[p + 14]
    x = djat(GJE - w, 1) + (VENDI_I - 3) * 34
    y = djat(LAE - BARI - kujtesa[p + 15] - 32, 1) + (VENDI_I - 3) * 20
    # Dy të parat krah për krah, pa mbuluar ikonat
    nëse VENDI_I < 2:
        y = djat(LAE - BARI - kujtesa[p + 15] - 32, 1)
        x = GJE - w - 16
        nëse VENDI_I == 0:
            x = 112
            nëse GJE > 900:
                x = 190
    nëse x + w > GJE:
        x = GJE - w
    nëse x < 0:
        x = 0
    z = LAE - BARI - kujtesa[p + 15] - 32
    nëse y > z:
        y = z
    VENDI_I = VENDI_I + 1
    nëse VENDI_I > 4:
        VENDI_I = 0
    vendose(p, x, y)

# a herë b pjesë c, pa humbur shifra
funksioni raport(a, b, c):
    k = pjeso(b, c)
    kthe a * k + lart(a, pjeso(mbetja * 64, c) * 1024)

funksioni zmadho(p):
    nëse kujtesa[p + 117]:
        kujtesa[p + 117] = 0
        permasat(p, kujtesa[p + 120], kujtesa[p + 121])
        kthe vendose(p, kujtesa[p + 118], kujtesa[p + 119])
    kujtesa[p + 117] = 1
    kujtesa[p + 118] = kujtesa[p + 60]
    kujtesa[p + 119] = kujtesa[p + 13]
    kujtesa[p + 120] = kujtesa[p + 14]
    kujtesa[p + 121] = kujtesa[p + 15]
    h = LAE - BARI - 32
    w = GJE
    # Fleta e një programi rritet pa u shtrembëruar
    nëse kujtesa[p + 62] == 0:
        w = raport(kujtesa[p + 115], h, kujtesa[p + 116])
        nëse w > GJE:
            w = GJE
    kujtesa[p + 14] = w
    kujtesa[p + 15] = h
    pamje_e_re(4 + kujtesa[p + 126], w, h + 32, C_SF)
    pista(p)
    vendose(p, djat(GJE - w, 1), 0)

funksioni njofto(t):
    LAJMI = t
    LAJMI_ORA = kujtesa[ORA]
    NDRYSHOI = 1

# Hap një nga programet e Vatrës. Secili ka vetëm një dritare
funksioni hap_vete(id):
    p = proces(id)
    nëse kujtesa[p]:
        kthe ngrije(p)
    mbush(p, 128, 0)
    kujtesa[p] = 6
    kujtesa[p + 62] = id
    kujtesa[p + 126] = 4 + id
    kujtesa[p + 18] = 100 + id
    kujtesa[p + 17] = kujtesa[TITUJT + id]
    kujtesa[p + 124] = kujtesa[IKONAT + id]
    permasat(p, kujtesa[GJERE_V + id], kujtesa[LARTE_V + id])
    vend_i_ri(p)
    ngrije(p)
    pista(p)
    nëse id == 2 dhe EF < 0:
        hap_ne_shkrues(0)
    nëse id == 6:
        pastro_fleten()

# Hap programin me numër i: e lexon nga disku, e përkthen dhe e nis. Po qe hapur, vetëm del përpara
funksioni hap(i, nga_e_para):
    k = djat(kujtesa[skedari(i)], 2)
    v = -1
    n = 0
    për j në rangu(SA_PROG):
        q = PROG + majt(j, 7)
        nëse kujtesa[q] == 0:
            nëse v < 0:
                v = j
        përndryshe:
            nëse kujtesa[q + 18] == k:
                nëse nga_e_para == 0:
                    ngrije(q)
                    kthe 0
                v = j
                n = q
                ndalo
    nëse v < 0:
        njofto("Janë hapur 5 programe. Mbyll një prej tyre")
        kthe 0
    p = PROG + majt(v, 7)
    x = kujtesa[p + 60]
    y = kujtesa[p + 13]
    m = MEM + v * PJESA
    k = skedari(i)
    mbush(p, 128, 0)
    kujtesa[p + 126] = v
    lexo_skedarin(i, BURIM)
    f = KODI + v * KODI_GJ
    EM = m
    g = perkthe(BURIM, kujtesa[k + 1], f)
    GABUAR_K = g
    nëse g:
        kujtesa[f] = 0
        kujtesa[f + 1] = 0
    pergatit_programin(p, m, f)
    kopjo(k + 2, p + 46, 14)
    kujtesa[p + 17] = p + 46
    kujtesa[p + 18] = djat(kujtesa[k], 2)
    kopjo(k + 16, IKONAT_P + majt(v, 4), 16)
    kujtesa[p + 124] = IKONAT_P + majt(v, 4)
    f = kujtesa[f + 1]
    kujtesa[p + 9] = bdhe(f, 1)
    w = 416
    h = 316
    nëse bdhe(f, 1):
        w = 400
        h = 400
        nëse bdhe(f, 2):
            h = 436
    kujtesa[p + 115] = w
    kujtesa[p + 116] = h
    c = C_SF
    nëse bdhe(f, 1):
        c = -1
    pamje_e_re(16 + v, w, h, c)
    nëse h == 436:
        rripi_i_tekstit()
    nëse LAE < 500 dhe bdhe(f, 1):
        w = 280
        h = djat(h * 22, 5)
    permasat(p, w, h)
    nëse n:
        vendose(p, x, y)
    përndryshe:
        vend_i_ri(p)
    kujtesa[p] = 1
    ngrije(p)
    pista(p)
    nëse GABUAR_K:
        P = p
        kujtesa[p] = 5
        kujtesa[p + 29] = GABUAR_K
        kujtesa[p + 5] = KRR
        trego_gabimin("Nuk e kuptoj")
    kthe GABUAR_K

GABUAR_K = 0
IKONAT_P = hapesire(80)

funksioni pergatit_programin(p, m, f):
    kujtesa[p + 10] = m
    kujtesa[p + 11] = m + RADHE
    g = kujtesa[f] * 3
    mbush(m, g, 0)
    kujtesa[p + 1] = f + 2
    kujtesa[p + 2] = m + g
    kujtesa[p + 3] = m
    m = m + RADHE
    kujtesa[p + 4] = m
    m = m + THELLE
    kujtesa[p + 6] = m
    kujtesa[p + 7] = m
    kujtesa[p + 12] = m + GRUMBULL
    # Lapsi: poshtë, i zi, dy pika i trashë, në mes të fletës
    kujtesa[p + 8] = 1
    kujtesa[p + 22] = C_ZI
    kujtesa[p + 23] = 16
    n_zero(p + 64)
    n_zero(p + 67)
    n_zero(p + 70)

# ==================== Çfarë shihet ====================
funksioni paraqit():
    nëse TAV:
        vizato_tavolinen()
    te(3)
    kopjo_pamjen(2, GJE, LAE)
    nëse Z >= 0 dhe Z < 24:
        ne_tavoline(Z)
        hije(TX8 + 2, TY8, 84, 82, -1)
    për i në rangu(HAPUR):
        p = kujtesa[RADHA + i]
        nëse kujtesa[p + 63] == 0:
            dritarja(p)
    nëse MENU:
        menyja()
    rripi()
    nëse LAJMI:
        w = gjeresia(LAJMI + 1, gjat(LAJMI), FB13) + 36
        x = djat(GJE - w, 1)
        kujtesa[G_R] = 16
        drejt(x, 14, w, 32, x17131D)
        mes(djat(GJE, 1), 35, LAJMI, -1, FB13)

funksioni vere_miun():
    te(0)
    kopjo_pamjen(3, GJE, LAE)
    x = MX * 8 + 4
    y = MY * 8 + 4
    # Shigjeta: një e errët pak më e madhe, dhe një e bardhë sipër saj
    shigjeta(x - 9, y - 18, 160, 0)
    shigjeta(x, y, 128, -1)

funksioni shigjeta(x, y, s, c):
    vere(x, y, x, y + s)
    kujtesa[G_N] = x + djat(s * 3, 2)
    kujtesa[G_SY] = y + djat(s * 11, 4)
    kujtesa[G_C] = c
    porosi(13)

funksioni rifresko():
    z = nen_mi()
    nëse z != Z:
        Z = z
        NDRYSHOI = 1
    për i në rangu(HAPUR):
        p = kujtesa[RADHA + i]
        nëse kujtesa[p + 61] dhe kujtesa[p + 63] == 0:
            perditeso(p)
            NDRYSHOI = 1
    nëse NDRYSHOI:
        NDRYSHOI = 0
        LEVIZI = 1
        paraqit()
    nëse LEVIZI:
        LEVIZI = 0
        vere_miun()

# ==================== Miu dhe tastiera ====================
funksioni dritarja_nen_mi():
    i = HAPUR
    përderisa i:
        i = i - 1
        p = kujtesa[RADHA + i]
        x = MX - kujtesa[p + 60]
        y = MY - kujtesa[p + 13]
        nëse kujtesa[p + 63] == 0 dhe x >= 0 dhe y >= 0:
            nëse x < kujtesa[p + 14] dhe y < kujtesa[p + 15] + 32:
                kthe p
    kthe 0

# Mbi çfarë është miu: 0 e lart ikonat, 200 e lart menyja, 300 butoni i menysë, 301 e lart doka
funksioni nen_mi():
    nëse MY >= LAE - BARI:
        nëse MX < 96 dhe (GJE > 700 ose MX < 44):
            kthe 300
        nëse MX >= DX dhe MX < DX + DN * DP:
            kthe 301 + pjeso(MX - DX, DP)
        kthe -1
    nëse MENU dhe MX > 8 dhe MX < 8 + M_W dhe MY > M_Y:
        nëse MX > 21 dhe MX < 417 dhe MY > M_Y + 60:
            i = pjeso(MY - M_Y - 60, 84) * 5 + pjeso(MX - 22, 79)
            nëse i < MZN:
                kthe 200 + i
        kthe 299
    nëse dritarja_nen_mi():
        kthe -1
    r = pjeso(LAE - BARI - 8, 86)
    nëse MX < 8 ose MY < 10:
        kthe -1
    k = pjeso(MX - 8, 88)
    i = pjeso(MY - 10, 86)
    nëse i >= r ose k * r + i >= SA:
        kthe -1
    kthe k * r + i

funksioni shtypje():
    i = nen_mi()
    nëse i == 300:
        kthe hap_menyne(1 - MENU)
    nëse i == 299:
        kthe
    nëse i > 300:
        p = kujtesa[DOK + i - 301]
        nëse MENU:
            hap_menyne(0)
        nëse p < 7 dhe p > 0:
            nëse kujtesa[proces(p)] == 0:
                kthe hap_vete(p)
            p = proces(p)
        nëse p == AKTIV dhe kujtesa[p + 63] == 0:
            kujtesa[p + 63] = 1
            kthe aktivizo_lart()
        kthe ngrije(p)
    nëse i > 199:
        kthe zgjidh_menyne(i - 200)
    nëse MENU:
        hap_menyne(0)
    nëse i >= 0:
        kthe hap(i, 0)
    p = dritarja_nen_mi()
    nëse p == 0:
        kthe
    ngrije(p)
    x = MX - kujtesa[p + 60]
    y = MY - kujtesa[p + 13]
    w = kujtesa[p + 14]
    TX = x
    TY = y
    nëse y < 32:
        nëse x > w - 30:
            kthe mbyll(p)
        nëse x > w - 57:
            kthe zmadho(p)
        nëse x > w - 84:
            kujtesa[p + 63] = 1
            kthe aktivizo_lart()
        TERHIQ = p
        kthe
    nëse x > w - 16 dhe y > kujtesa[p + 15] + 16:
        RRIT = p
        TX = w - x
        TY = kujtesa[p + 15] - y
        kthe
    nëse kujtesa[p + 62]:
        KAPUR = p
        kthe thirr(kujtesa[A_SHTYP + kujtesa[p + 62]], p, x, y - 32, 1)
    nëse kujtesa[p] == 5:
        k = kujtesa[p + 5]
        për i në rangu(SA):
            nëse djat(kujtesa[skedari(i)], 2) == kujtesa[p + 18]:
                hap_vete(2)
                hap_ne_shkrues(i)
                kthe shko_te(k - 1, 0)

funksioni miu():
    x = kujtesa[MIU_X]
    y = kujtesa[MIU_Y]
    b = kujtesa[MIU_B]
    m = 0
    nëse x != MX ose y != MY:
        LEVIZI = 1
        m = 1
        MX = x
        MY = y
    nëse b dhe jo MB:
        shtypje()
        m = 0
    nëse b == 0:
        TERHIQ = 0
        RRIT = 0
        KAPUR = 0
    MB = b
    k = kujtesa[RROTA]
    nëse k:
        kujtesa[RROTA] = 0
        p = dritarja_nen_mi()
        nëse p dhe kujtesa[p + 62]:
            thirr(kujtesa[A_SHTYP + kujtesa[p + 62]], p, k, MY - kujtesa[p + 13] - 32, 4)
    nëse m == 0:
        kthe
    nëse TERHIQ:
        nëse kujtesa[TERHIQ + 117]:
            kthe
        kthe vendose(TERHIQ, MX - TX, MY - TY)
    nëse RRIT:
        kthe rrite(RRIT, MX - kujtesa[RRIT + 60] + TX, MY - kujtesa[RRIT + 13] + TY)
    p = KAPUR
    nëse p:
        kthe thirr(kujtesa[A_SHTYP + kujtesa[p + 62]], p, MX - kujtesa[p + 60], MY - kujtesa[p + 13] - 32, 2)
    p = dritarja_nen_mi()
    nëse p dhe kujtesa[p + 62] == 3 dhe KA_M:
        sh_llogarit(p, MX - kujtesa[p + 60], MY - kujtesa[p + 13] - 32, 0)

funksioni rrite(p, w, h):
    kujtesa[p + 117] = 0
    nëse kujtesa[p + 62] == 0:
        # Fleta mban përpjesëtimin e saj
        nëse w < 160:
            w = 160
        nëse w > 800:
            w = 800
        h = raport(kujtesa[p + 116], w, kujtesa[p + 115])
        nëse h > LAE - BARI - 40:
            kthe
    përndryshe:
        nëse w < 340:
            w = 340
        nëse h < 260:
            h = 260
    permasat(p, w, h)

funksioni tastiera():
    k = kujtesa[TASTI]
    përderisa k:
        nëse MENU:
            tasti_i_menyse(k)
        përndryshe:
            p = AKTIV
            nëse p:
                nëse kujtesa[p + 62]:
                    thirr(kujtesa[A_TASTI + kujtesa[p + 62]], p, k)
                përndryshe:
                    nëse kujtesa[p] == 3:
                        tasti_i_programit(p, k)
        k = kujtesa[TASTI]

funksioni tasti_i_menyse(k):
    NDRYSHOI = 1
    n = gjat(MK)
    nëse k == 27:
        kthe hap_menyne(0)
    nëse k == 13:
        nëse MZN:
            zgjidh_menyne(0)
        kthe
    nëse k == 8:
        nëse n:
            n = n - 1
    përndryshe:
        nëse k > 31 dhe k != 127 dhe n < 16:
            kujtesa[MK + 1 + n] = k
            n = n + 1
    kujtesa[MK] = 8192 + n
    kerko()

funksioni tasti_i_programit(p, k):
    nëse k < 32 dhe k != 13 dhe k != 8 ose k == 127:
        kthe
    hyr(p)
    n = kujtesa[p + 32]
    nëse k == 13:
        TG = 0
        për i në rangu(n):
            vendos(kujtesa[p + 73 + i])
        nëse jo kujtesa[p + 9]:
            fleta()
            SFK = C_SF
            y = kujtesa[p + 31] * 19 + 21
            drejt(0, y - 15, kujtesa[p + 115], 20, C_SF)
            kujtesa[p + 30] = 2
            shfaq_tb(C_TH)
            rresht_i_ri()
        a = tekst_nga_tb()
        nëse a:
            shty(4, a, 0)
        nëse NDAL == 0:
            kujtesa[p] = 1
    përndryshe:
        nëse k == 8:
            nëse n:
                n = n - 1
        përndryshe:
            nëse n < 40:
                kujtesa[p + 73 + n] = k
                n = n + 1
        kujtesa[p + 32] = n
        shfaq_hyrjen()
    dil()

# ==================== Fillimi ====================
funksioni koha_ec(d):
    për i në rangu(SA_PROG):
        p = PROG + majt(i, 7)
        nëse kujtesa[p]:
            t = kujtesa[p + 21] + d
            përderisa t >= 60:
                t = t - 60
                kujtesa[p + 20] = kujtesa[p + 20] + 1
            kujtesa[p + 21] = t
            nëse kujtesa[p] == 2 dhe kujtesa[ORA] - kujtesa[p + 19] >= 0:
                kujtesa[p] = 1

# Zgjedhjet e tua ruhen në pjesën 3 të diskut
funksioni ruaj_zgjedhjet():
    kujtesa[BURIM] = 77
    kujtesa[BURIM + 1] = SFONDI
    kujtesa[BURIM + 2] = TE_E
    kujtesa[BURIM + 3] = TH
    kujtesa[BURIM + 4] = MADH
    disku(3, BURIM, 2)

funksioni lexo_zgjedhjet():
    disku(3, BURIM, 1)
    nëse kujtesa[BURIM] == 77:
        SFONDI = bdhe(kujtesa[BURIM + 1], 3)
        TE_E = bdhe(kujtesa[BURIM + 2], 1)
        TH = mbetje(kujtesa[BURIM + 3], 6)
        MADH = mbetje(kujtesa[BURIM + 4], 3)

funksioni ndrysho_ekranin():
    pergatit_ekranin()
    për i në rangu(HAPUR):
        p = kujtesa[RADHA + i]
        nëse kujtesa[p + 117]:
            kujtesa[p + 117] = 0
            zmadho(p)
        përndryshe:
            permasat(p, kujtesa[p + 14], kujtesa[p + 15])
            vendose(p, kujtesa[p + 60], kujtesa[p + 13])

funksioni fillimi():
    NDAL = 0
    n_nga(1, ANS)
    kujtesa[KA_R + 1] = 1
    lexo_zgjedhjet()
    tema()
    GJE = kujtesa[GJERESITE + MADH]
    LAE = kujtesa[LARTESITE + MADH]
    pamje_e_re(0, GJE, LAE, x17131D)
    kujtesa[TREGO] = 1
    t = kujtesa[ORA]
    lexo_drejtorine()
    për i në rangu(MUNDESI):
        # Flaka rritet ndërsa Vatra përgatitet
        te(0)
        drejt(0, 0, GJE, LAE, x17131D)
        flaka(djat(GJE, 1), djat(LAE, 1) + 10, 8 + djat(kujtesa[ORA] - t, 2) + bdhe(djat(kujtesa[ORA], 2), 1))
        mes(djat(GJE, 1), djat(LAE, 1) + 60, "Vatra", -1, 113)
        kujtesa[TREGO] = 1
        nëse kujtesa[ORA] - t >= NISJA:
            ndalo
    pergatit_ekranin()
    pastro_grafikun()
    ora_fundit = kujtesa[ORA]
    MX = djat(GJE, 1)
    MY = djat(LAE, 1)
    përderisa 1:
        t = kujtesa[ORA]
        koha_ec(t - ora_fundit)
        ora_fundit = t
        nëse kujtesa[MINUTAT] != MINUTA:
            MINUTA = kujtesa[MINUTAT]
            NDRYSHOI = 1
        nëse LAJMI dhe t - LAJMI_ORA > 180:
            LAJMI = 0
            NDRYSHOI = 1
        i = kujtesa[HAPE]
        nëse i:
            kujtesa[HAPE] = 0
            lexo_drejtorine()
            TAV = 1
            nëse i == 200:
                # Ekrani i vërtetë ndryshoi madhësi
                ndrysho_ekranin()
                GR_D = 1
                i = 0
            nëse i > 100:
                hap_vete(i - 100)
            nëse i > 0 dhe i < 25:
                hap(i - 1, 1)
        miu()
        tastiera()
        mat_punen(t)
        # Programet e hapura ndajnë kohën mes tyre
        n = 12
        përderisa n:
            n = n - 1
            j = 0
            për i në rangu(SA_PROG):
                p = PROG + majt(i, 7)
                nëse kujtesa[p] == 1:
                    j = 1
                    hyr(p)
                    ekzekuto(250)
                    dil()
            nëse j == 0 ose kujtesa[ORA] - t > 1:
                n = 0
        rifresko()
        kujtesa[TREGO] = 1

MINUTA = -1
MUNDESI = 5000
`;
})(typeof module === 'object' ? module.exports : window);
