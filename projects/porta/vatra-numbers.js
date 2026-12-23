// Vatra, part 1: numbers with a floating point, written in low-level Fillo
(function (root) {
root.VATRA_NUMBERS = `
# ==================== Numrat ====================
# Një numër ka tre fjalë. Dy të fundit janë 32 shifrat e para dyshe, dhe e para nga to është gjithmonë 1.
# Fjala e parë mban llojin (3), shenjën (8) dhe vendin e presjes: 1.0 e ka vendin 2048. Zeroja është 3, 0, 0.
# Kështu numrat e plotë deri në 4 miliardë janë të saktë, dhe të tjerët kanë rreth 9 shifra
NH = 0
NL = 0
NX = 0

funksioni n_zero(r):
    kujtesa[r] = 3
    kujtesa[r + 1] = 0
    kujtesa[r + 2] = 0

funksioni n_kopjo(a, r):
    kujtesa[r] = kujtesa[a]
    kujtesa[r + 1] = kujtesa[a + 1]
    kujtesa[r + 2] = kujtesa[a + 2]

# Vendos numrin NH, NL (me shifrat e tjera në NX) te r. e është vendi i presjes, s shenja
funksioni n_vendos(r, e, s):
    h = NH
    l = NL
    x = NX
    nëse h == 0:
        nëse l == 0 dhe x == 0:
            kthe n_zero(r)
        përderisa h == 0:
            h = l
            l = x
            x = 0
            e = e - 16
    përderisa h > 0:
        h = h + h + djat(l, 15)
        l = l + l + djat(x, 15)
        x = x + x
        e = e - 1
    nëse x < 0:
        l = l + 1
        nëse l == 0:
            h = h + 1
            nëse h == 0:
                h = -32768
                e = e + 1
    nëse e < 1:
        kthe n_zero(r)
    nëse e > 4094:
        gabim(11)
        e = 4094
    kujtesa[r] = majt(e, 4) + s + 3
    kujtesa[r + 1] = h
    kujtesa[r + 2] = l

# Nga një numër i plotë me 16 shifra dyshe
funksioni n_nga(i, r):
    s = 0
    nëse i < 0:
        i = -i
        s = 8
    NH = i
    NL = 0
    NX = 0
    n_vendos(r, 2063, s)

funksioni n_mbledh_s(a, b, r, sb):
    nëse kujtesa[b + 1] == 0:
        kthe n_kopjo(a, r)
    nëse kujtesa[a + 1] == 0:
        n_kopjo(b, r)
        nëse bdhe(kujtesa[r], 8) != sb:
            kujtesa[r] = bxor(kujtesa[r], 8)
        kthe
    sa = bdhe(kujtesa[a], 8)
    e = djat(kujtesa[a], 4)
    d = e - djat(kujtesa[b], 4)
    # Më i madhi vjen i pari
    nëse d < 0 ose d == 0 dhe (nen(kujtesa[a + 1], kujtesa[b + 1]) ose kujtesa[a + 1] == kujtesa[b + 1] dhe nen(kujtesa[a + 2], kujtesa[b + 2])):
        z = a
        a = b
        b = z
        z = sa
        sa = sb
        sb = z
        e = e - d
        d = -d
    nëse d > 40:
        n_kopjo(a, r)
        kujtesa[r] = bose(bdhe(kujtesa[r], -9), sa)
        kthe
    h = kujtesa[b + 1]
    l = kujtesa[b + 2]
    x = 0
    përderisa d > 15:
        x = l
        l = h
        h = 0
        d = d - 16
    nëse d:
        z = 16 - d
        x = bose(djat(x, d), majt(l, z))
        l = bose(djat(l, d), majt(h, z))
        h = djat(h, d)
    p = kujtesa[a + 1]
    q = kujtesa[a + 2]
    nëse sa == sb:
        NX = x
        z = q + l
        c = nen(z, q)
        NL = z
        z = p + h
        k = nen(z, p)
        z = z + c
        nëse c dhe z == 0:
            k = 1
        nëse k:
            NX = bose(djat(x, 1), majt(NL, 15))
            NL = bose(djat(NL, 1), majt(z, 15))
            z = bose(djat(z, 1), -32768)
            e = e + 1
        NH = z
    përndryshe:
        NX = -x
        c = x != 0
        z = q - l
        k = nen(q, l) + nen(z, c)
        NL = z - c
        NH = p - h - k
    n_vendos(r, e, sa)

funksioni n_mbledh(a, b, r):
    n_mbledh_s(a, b, r, bdhe(kujtesa[b], 8))

funksioni n_zbrit(a, b, r):
    n_mbledh_s(a, b, r, 8 - bdhe(kujtesa[b], 8))

funksioni n_ktheje(a):
    nëse kujtesa[a + 1]:
        kujtesa[a] = bxor(kujtesa[a], 8)

funksioni n_shumezo(a, b, r):
    p = kujtesa[a + 1]
    q = kujtesa[a + 2]
    x = kujtesa[b + 1]
    y = kujtesa[b + 2]
    nëse p == 0 ose x == 0:
        kthe n_zero(r)
    e = djat(kujtesa[a], 4) + djat(kujtesa[b], 4) - 2047
    s = bdhe(bxor(kujtesa[a], kujtesa[b]), 8)
    # Katër shumëzime me nga 16 shifra dyshe
    NX = lart(q, y)
    NL = lart(p, y)
    NH = lart(p, x)
    m = p * y
    NX = NX + m
    c = nen(NX, m)
    m = q * x
    NX = NX + m
    c = c + nen(NX, m)
    NL = NL + c
    d = nen(NL, c)
    m = lart(q, x)
    NL = NL + m
    d = d + nen(NL, m)
    m = p * x
    NL = NL + m
    NH = NH + d + nen(NL, m)
    n_vendos(r, e, s)

funksioni n_pjesto(a, b, r):
    x = kujtesa[b + 1]
    y = kujtesa[b + 2]
    nëse x == 0:
        n_zero(r)
        kthe gabim(3)
    h = kujtesa[a + 1]
    l = kujtesa[a + 2]
    nëse h == 0:
        kthe n_zero(r)
    e = djat(kujtesa[a], 4) - djat(kujtesa[b], 4) + 2048
    s = bdhe(bxor(kujtesa[a], kujtesa[b]), 8)
    p = 0
    q = 0
    m = 0
    nëse nen(h, x) ose h == x dhe nen(l, y):
        e = e - 1
        m = djat(h, 15)
        h = h + h + djat(l, 15)
        l = l + l
    i = 32
    përderisa i:
        p = p + p + djat(q, 15)
        q = q + q
        nëse m ose nen(x, h) ose h == x dhe jo nen(l, y):
            h = h - x - nen(l, y)
            l = l - y
            q = q + 1
        m = djat(h, 15)
        h = h + h + djat(l, 15)
        l = l + l
        i = i - 1
    NH = p
    NL = q
    NX = 0
    nëse m ose nen(x, h) ose h == x dhe jo nen(l, y):
        NX = -32768
    n_vendos(r, e, s)

# -1, 0 ose 1
funksioni n_krahaso(a, b):
    s = bdhe(kujtesa[a], 8)
    nëse s != bdhe(kujtesa[b], 8):
        nëse s:
            kthe -1
        kthe 1
    g = 1
    nëse s:
        g = -1
    për i në rangu(3):
        x = kujtesa[a + i]
        y = kujtesa[b + i]
        nëse x != y:
            nëse nen(x, y):
                kthe -g
            kthe g
    kthe 0

# Heq shifrat pas presjes. mbetja bëhet 1 kur kishte
funksioni n_prit(a, r):
    e = djat(kujtesa[a], 4) - 2048
    h = kujtesa[a + 1]
    l = kujtesa[a + 2]
    mbetja = 0
    nëse h == 0 ose e < 0:
        mbetja = h != 0
        kthe n_zero(r)
    n_kopjo(a, r)
    nëse e < 15:
        m = djat(32767, e)
        nëse l ose bdhe(h, m):
            mbetja = 1
        kujtesa[r + 1] = h - bdhe(h, m)
        kujtesa[r + 2] = 0
        kthe
    nëse e < 31:
        m = djat(32767, e - 16)
        nëse e == 15:
            m = -1
        nëse bdhe(l, m):
            mbetja = 1
        kujtesa[r + 2] = l - bdhe(l, m)

funksioni n_dysheme(a, r):
    s = bdhe(kujtesa[a], 8)
    n_prit(a, r)
    nëse s dhe mbetja:
        n_zbrit(r, N_NJE, r)

funksioni n_rrumbullako(a, r):
    n_mbledh(a, N_GJYSME, r)
    n_dysheme(r, r)

# Si numër i plotë me 16 shifra. mbetja është 1 kur kishte shifra pas presjes
funksioni n_plote(a):
    e = djat(kujtesa[a], 4) - 2048
    h = kujtesa[a + 1]
    mbetja = 0
    nëse h == 0:
        kthe 0
    nëse e < 0:
        mbetja = 1
        kthe 0
    nëse e > 14:
        h = 32767
    përndryshe:
        mbetja = kujtesa[a + 2] != 0 ose bdhe(h, djat(32767, e)) != 0
        h = djat(h, 15 - e)
    nëse bdhe(kujtesa[a], 8):
        kthe -h
    kthe h

# Numri herë 2 në fuqinë k, i rrumbullakosur: për pikat e ekranit
funksioni n_shkalle(a, k):
    nëse kujtesa[a + 1] == 0:
        kthe 0
    e = djat(kujtesa[a], 4) + k - 2048
    nëse e < -1:
        kthe 0
    nëse e > 14:
        h = 32767
    përndryshe:
        h = djat(djat(kujtesa[a + 1], 14 - e) + 1, 1)
        nëse e == -1:
            h = 1
        nëse h < 0:
            h = 32767
    nëse bdhe(kujtesa[a], 8):
        kthe -h
    kthe h

funksioni n_mbetje(a, b, r):
    n_pjesto(a, b, NT1)
    n_dysheme(NT1, NT1)
    n_shumezo(NT1, b, NT1)
    n_kopjo(b, NT2)
    n_zbrit(a, NT1, r)
    nëse kujtesa[r + 1] dhe bdhe(bxor(kujtesa[r], kujtesa[NT2]), 8):
        n_mbledh(r, NT2, r)

NT1 = hapesire(3)
NT2 = hapesire(3)
NT3 = hapesire(3)
NT4 = hapesire(3)
NT5 = hapesire(3)
NT6 = hapesire(3)
NT7 = hapesire(3)

# a // b, pa gabimin që mund të sjellë rrumbullakimi
funksioni n_heresi(a, b, r):
    n_pjesto(a, b, NT3)
    n_dysheme(NT3, NT3)
    n_shumezo(NT3, b, NT1)
    n_zbrit(a, NT1, NT1)
    nëse kujtesa[NT1 + 1] dhe bdhe(bxor(kujtesa[NT1], kujtesa[b]), 8):
        n_zbrit(NT3, N_NJE, NT3)
    n_kopjo(NT3, r)

# Pastron gabimet më të vogla se një e miliarda
funksioni n_pastro(r):
    n_mbledh(r, N_DY, r)
    n_zbrit(r, N_DY, r)

# Shumë e fuqive të x*x: k[0] + k[1]*x2 + k[2]*x2*x2 ... Tabela k ka n numra
funksioni n_seri(x, k, n, r):
    k = k + n * 3 - 3
    n_kopjo(k, r)
    përsërit n - 1 herë:
        k = k - 3
        n_shumezo(r, x, r)
        n_mbledh(r, k, r)

# Sinusi në gradë
funksioni n_sin(a, r):
    n_mbetje(a, N_360, NT4)
    s = 0
    nëse n_krahaso(NT4, N_180) >= 0:
        n_zbrit(NT4, N_180, NT4)
        s = 1
    nëse n_krahaso(NT4, N_90) > 0:
        n_zbrit(N_180, NT4, NT4)
    c = n_krahaso(NT4, N_45) > 0
    nëse c:
        n_zbrit(N_90, NT4, NT4)
    n_shumezo(NT4, N_GRADE, NT4)
    n_shumezo(NT4, NT4, NT5)
    nëse c:
        n_seri(NT5, S_COS, 7, r)
    përndryshe:
        n_seri(NT5, S_SIN, 6, r)
        n_shumezo(r, NT4, r)
    n_pastro(r)
    nëse s:
        n_ktheje(r)

funksioni n_cos(a, r):
    n_zbrit(N_90, a, NT6)
    n_sin(NT6, r)

funksioni n_rrenje(a, r):
    nëse kujtesa[a + 1] == 0:
        kthe n_zero(r)
    nëse bdhe(kujtesa[a], 8):
        n_zero(r)
        kthe gabim(13)
    n_kopjo(a, NT4)
    e = djat(kujtesa[a], 4) - 2048
    n_kopjo(N_NJE, NT5)
    kujtesa[NT5] = majt(sar(e, 1) + 2048, 4) + 3
    përsërit 6 herë:
        n_pjesto(NT4, NT5, NT6)
        n_mbledh(NT5, NT6, NT5)
        kujtesa[NT5] = kujtesa[NT5] - 16
    # Nëse një numër i plotë pranë saj është rrënja e saktë, merret ai
    n_rrumbullako(NT5, NT6)
    n_shumezo(NT6, NT6, NT7)
    nëse n_krahaso(NT7, NT4) == 0:
        kthe n_kopjo(NT6, r)
    n_kopjo(NT5, r)

# Logaritmi natyror
funksioni n_ln(a, r):
    nëse kujtesa[a + 1] == 0 ose bdhe(kujtesa[a], 8):
        n_zero(r)
        kthe gabim(13)
    e = djat(kujtesa[a], 4) - 2048
    n_kopjo(a, NT4)
    kujtesa[NT4] = -32765
    nëse n_krahaso(NT4, N_RRDY) > 0:
        kujtesa[NT4] = 32755
        e = e + 1
    n_zbrit(NT4, N_NJE, NT5)
    n_mbledh(NT4, N_NJE, NT6)
    n_pjesto(NT5, NT6, NT4)
    n_shumezo(NT4, NT4, NT5)
    n_seri(NT5, S_LN, 8, NT6)
    n_shumezo(NT6, NT4, NT6)
    n_nga(e, NT4)
    n_shumezo(NT4, N_LN2, NT4)
    n_mbledh(NT4, NT6, r)

funksioni n_exp(a, r):
    n_shumezo(a, N_1LN2, NT4)
    n_rrumbullako(NT4, NT4)
    k = n_plote(NT4)
    nëse k > 2040:
        n_zero(r)
        kthe gabim(11)
    nëse k < -2040:
        kthe n_zero(r)
    n_shumezo(NT4, N_LN2, NT4)
    n_zbrit(a, NT4, NT4)
    n_seri(NT4, S_EXP, 11, r)
    kujtesa[r] = kujtesa[r] + majt(k, 4)

funksioni n_fuqi(a, b, r):
    n_kopjo(a, NT5)
    k = n_plote(b)
    nëse mbetja == 0 dhe k < 5000 dhe k > -5000:
        s = k < 0
        nëse s:
            k = -k
        n_kopjo(N_NJE, NT4)
        përderisa k:
            nëse bdhe(k, 1):
                n_shumezo(NT4, NT5, NT4)
            k = djat(k, 1)
            nëse k:
                n_shumezo(NT5, NT5, NT5)
            nëse NDAL:
                k = 0
        nëse s:
            n_pjesto(N_NJE, NT4, NT4)
        kthe n_kopjo(NT4, r)
    nëse n_krahaso(b, N_GJYSME) == 0:
        kthe n_rrenje(a, r)
    nëse kujtesa[a + 1] == 0:
        kthe n_zero(r)
    n_kopjo(b, NT7)
    n_ln(NT5, NT3)
    n_shumezo(NT3, NT7, NT3)
    n_exp(NT3, r)

# Këndi, në gradë, me tangjent a
funksioni n_atan(a, r):
    n_kopjo(a, NT4)
    s = bdhe(kujtesa[a], 8)
    nëse s:
        n_ktheje(NT4)
    c = n_krahaso(NT4, N_NJE) > 0
    nëse c:
        n_pjesto(N_NJE, NT4, NT4)
    d = n_krahaso(NT4, N_TAN15) > 0
    nëse d:
        n_shumezo(NT4, N_RR3, NT5)
        n_zbrit(NT5, N_NJE, NT5)
        n_mbledh(NT4, N_RR3, NT6)
        n_pjesto(NT5, NT6, NT4)
    n_shumezo(NT4, NT4, NT5)
    n_seri(NT5, S_ATAN, 9, NT6)
    n_shumezo(NT6, NT4, NT6)
    n_pjesto(NT6, N_GRADE, NT6)
    nëse d:
        n_mbledh(NT6, N_30, NT6)
    nëse c:
        n_zbrit(N_90, NT6, NT6)
    n_pastro(NT6)
    n_kopjo(NT6, r)
    nëse s:
        n_ktheje(r)

funksioni n_asin(a, r):
    n_shumezo(a, a, NT7)
    n_zbrit(N_NJE, NT7, NT7)
    nëse bdhe(kujtesa[NT7], 8):
        n_zero(r)
        kthe gabim(13)
    nëse kujtesa[NT7 + 1] == 0:
        s = bdhe(kujtesa[a], 8)
        n_kopjo(N_90, r)
        nëse s:
            n_ktheje(r)
        kthe
    n_kopjo(a, NT3)
    n_rrenje(NT7, NT6)
    n_pjesto(NT3, NT6, NT6)
    n_atan(NT6, r)

# ==================== Numrat si tekst ====================
TG = 0
TB = hapesire(400)
ND1 = hapesire(3)
ND2 = hapesire(3)

funksioni vendos(k):
    nëse TG < 399:
        kujtesa[TB + TG] = k
        TG = TG + 1

funksioni vendos_plote(n):
    q = pjeso(n, 10)
    r = mbetja
    nëse q:
        vendos_plote(q)
    vendos(48 + r)

# Një numër pa shenjë me 32 shifra dyshe
funksioni vendos_32(h, l):
    f = 0
    i = 0
    përderisa i < 20:
        a = kujtesa[DHJETAT + i]
        b = kujtesa[DHJETAT + i + 1]
        d = 0
        përderisa nen(a, h) ose a == h dhe jo nen(l, b):
            h = h - a - nen(l, b)
            l = l - b
            d = d + 1
        nëse d ose f ose i == 18:
            vendos(48 + d)
            f = 1
        i = i + 2

# Shkruan numrin me më e shumta "shifra" shifra dhe "pas" pas presjes
funksioni vendos_numer(a, shifra, pas):
    n_kopjo(a, ND1)
    nëse bdhe(kujtesa[a], 8):
        kujtesa[ND1] = kujtesa[ND1] - 8
    m = TG
    vendos(45)
    p = 0
    e = djat(kujtesa[ND1], 4)
    nëse e > 2079 ose pas > 6 dhe e < 2032 dhe kujtesa[ND1 + 1]:
        # Shumë i madh ose shumë i vogël: 1.23e40
        përderisa n_krahaso(ND1, N_MILIARD) >= 0:
            n_pjesto(ND1, N_MILIARD, ND1)
            p = p + 9
        përderisa n_krahaso(ND1, N_DHJETE) >= 0:
            n_pjesto(ND1, N_DHJETE, ND1)
            p = p + 1
        përderisa n_krahaso(ND1, N_NJE) < 0:
            n_shumezo(ND1, N_DHJETE, ND1)
            p = p - 1
        shifra = 9
        pas = 8
    # Sa shifra para presjes?
    k = 1
    i = 16
    përderisa i >= 0:
        n_vendos_32(kujtesa[DHJETAT + i], kujtesa[DHJETAT + i + 1], ND2)
        nëse n_krahaso(ND1, ND2) >= 0:
            k = k + 1
            i = i - 2
        përndryshe:
            i = -1
    k = shifra - k
    nëse k > pas:
        k = pas
    nëse k < 0:
        k = 0
    nëse k < 10 dhe djat(kujtesa[ND1], 4) < 2079:
        n_mbledh(ND1, GJYSMAT + k * 3, ND1)
    # Pjesa e plotë në x, y dhe pjesa pas presjes në h, l
    e = djat(kujtesa[ND1], 4) - 2048
    x = 0
    y = 0
    h = kujtesa[ND1 + 1]
    l = kujtesa[ND1 + 2]
    nëse e < 0:
        e = -1 - e
        përderisa e > 15:
            l = h
            h = 0
            e = e - 16
        nëse e:
            l = bose(djat(l, e), majt(h, 16 - e))
            h = djat(h, e)
    përndryshe:
        nëse e > 31:
            e = 31
        e = e + 1
        përderisa e > 15:
            x = y
            y = h
            h = l
            l = 0
            e = e - 16
        nëse e:
            z = 16 - e
            x = bose(majt(x, e), djat(y, z))
            y = bose(majt(y, e), djat(h, z))
            h = bose(majt(h, e), djat(l, z))
            l = majt(l, e)
    vendos_32(x, y)
    f = TG
    vendos(46)
    përsërit k herë:
        d = shumezo32(l, 10)
        l = mbetja
        z = shumezo32(h, 10)
        h = mbetja + d
        z = z + nen(h, d)
        vendos(48 + z)
        nëse z:
            f = TG
    TG = f
    nëse p:
        vendos(101)
        nëse p < 0:
            vendos(45)
            p = -p
        vendos_plote(p)
    # Shenja minus mbetet vetëm kur numri nuk u bë zero
    nëse bdhe(kujtesa[a], 8) == 0 ose TG == m + 2 dhe kujtesa[TB + m + 1] == 48:
        TG = TG - 1
        kopjo(TB + m + 1, TB + m, TG - m)

funksioni n_vendos_32(h, l, r):
    NH = h
    NL = l
    NX = 0
    n_vendos(r, 2079, 0)

# Lexon një numër nga teksti që fillon te a. Kthen sa shkronja mori
funksioni n_lexo(a, n, r):
    h = 0
    l = 0
    p = 0
    f = 0
    i = 0
    x = 0
    përderisa i < n:
        k = kujtesa[a + i]
        nëse k == 46 dhe f == 0:
            f = 1
        përndryshe:
            nëse k < 48 ose k > 57:
                ndalo
            nëse nen(h, 6553):
                d = shumezo32(l, 10)
                l = mbetja + k - 48
                h = h * 10 + d + nen(l, k - 48)
                p = p - f
            përndryshe:
                p = p + 1 - f
        i = i + 1
    n_vendos_32(h, l, r)
    nëse f dhe kujtesa[a + i - 1] == 46:
        i = i - 1
    përderisa p > 0:
        n_shumezo(r, N_DHJETE, r)
        p = p - 1
    nëse p < 0:
        p = p + p
        n_vendos_32(kujtesa[DHJETAT + 18 + p], kujtesa[DHJETAT + 19 + p], ND2)
        n_pjesto(r, ND2, r)
    kthe i
`;

// The same numbers in JavaScript, exactly as Vatra writes them: used for the tables, and by the tests
function threeWords(v) {
  if (!v) return [3, 0, 0]; const s = v < 0 ? 8 : 0; v = Math.abs(v); let e = Math.floor(Math.log2(v)); if (2 ** e > v) e--; if (2 ** (e + 1) <= v) e++;
  let m = Math.round(v / 2 ** e * 2 ** 31); if (m >= 2 ** 32) { m /= 2; e++; } return [((e + 2048 << 4) + s + 3) & 65535, Math.floor(m / 65536), m % 65536];
}
const fromWords = ([t, h, l]) => (t & 8 ? -1 : 1) * (h * 65536 + l) / 2 ** 31 * 2 ** (((t & 65535) >> 4) - 2048);
const fact = n => n < 2 ? 1 : n * fact(n - 1);
function numberTables() {
  const one = (name, v) => `${name} = [${threeWords(v).join(', ')}]`, many = (name, list) => `${name} = [${list.flatMap(threeWords).join(', ')}]`;
  const list = [one('N_NJE', 1), one('N_DY', 2), one('N_GJYSME', 0.5), one('N_DHJETE', 10), one('N_MILIARD', 1e9), one('N_360', 360), one('N_180', 180), one('N_90', 90), one('N_45', 45), one('N_30', 30), one('N_GRADE', Math.PI / 180), one('N_PI', Math.PI), one('N_E', Math.E), one('N_LN2', Math.LN2), one('N_1LN2', 1 / Math.LN2), one('N_LN10', Math.LN10), one('N_RRDY', Math.SQRT2), one('N_RR3', Math.sqrt(3)), one('N_TAN15', Math.tan(Math.PI / 12))];
  list.push(many('S_SIN', [0, 1, 2, 3, 4, 5].map(i => (i % 2 ? -1 : 1) / fact(2 * i + 1))), many('S_COS', [0, 1, 2, 3, 4, 5, 6].map(i => (i % 2 ? -1 : 1) / fact(2 * i))), many('S_LN', [0, 1, 2, 3, 4, 5, 6, 7].map(i => 2 / (2 * i + 1))), many('S_EXP', Array.from({ length: 11 }, (_, i) => 1 / fact(i))), many('S_ATAN', Array.from({ length: 9 }, (_, i) => (i % 2 ? -1 : 1) / (2 * i + 1))), many('GJYSMAT', Array.from({ length: 10 }, (_, i) => 0.5 / 10 ** i)));
  list.push(`DHJETAT = [${Array.from({ length: 10 }, (_, i) => 10 ** (9 - i)).flatMap(v => [Math.floor(v / 65536), v % 65536]).join(', ')}]`);
  return list.join('\n');
}
Object.assign(root, { threeWords, fromWords, numberTables });
})(typeof module === 'object' ? module.exports : window);
