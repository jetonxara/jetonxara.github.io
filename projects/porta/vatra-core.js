// Vatra, part 2: the memory of the programs, the machine that runs Fillo, its commands, the disk and the compiler
(function (root) {
root.VATRA_CORE = `
# ==================== 3. Kujtesa e programeve ====================
# Një vlerë ka tre fjalë: llojin dhe dy fjalë të tjera.
# Llojet: 0 pa vlerë, 1 Asgjë, 2 po ose jo, 3 numër, 4 tekst, 5 listë
P = 0
PC = 0
KU = 0
BA = 0
KT = 0
HP = 0
HE = 0
HF = 0
HT = 0
NDAL = 0
RADHE = 1000
THELLE = 200
GRUMBULL = 1400
PJESA = 4000
KODI_GJ = 1100
SA_PROG = 5
PROG = hapesire(1408)
MEM = hapesire(20000)
KODI = hapesire(5500)
BURIM = hapesire(2048)
LLOG = 0

funksioni gabim(k):
    nëse LLOG:
        nëse C_G == 0:
            C_G = k
        kthe 0
    nëse NDAL == 0:
        kujtesa[P] = 5
        kujtesa[P + 29] = k
        NDAL = 1
    kthe 0

funksioni kopjo_o(p):
    nëse nen(p, HT) ose jo nen(p, HT + GRUMBULL):
        kthe p
    k = kujtesa[p]
    nëse k == -1:
        kthe kujtesa[p + 1]
    d = bdhe(k, 8191)
    nëse d == 0:
        d = 1
    q = HP
    kopjo(p, q, d + 1)
    HP = HP + d + 1
    kujtesa[p] = -1
    kujtesa[p + 1] = q
    kthe q

funksioni sposto(a):
    nëse bdhe(kujtesa[a], 7) > 3:
        kujtesa[a + 1] = kopjo_o(kujtesa[a + 1])

# Kur grumbulli mbushet, kopjohen vetëm gjërat që programi i përdor ende
funksioni pastrim():
    a = HF
    HF = HT
    HT = a
    HP = HF
    HE = HF + GRUMBULL
    a = kujtesa[P + 10]
    përderisa nen(a, KU):
        sposto(a)
        a = a + 3
    s = HF
    përderisa nen(s, HP):
        k = kujtesa[s]
        n = bdhe(k, 8191)
        l = djat(k, 13)
        nëse l == 2:
            kujtesa[s + 2] = kopjo_o(kujtesa[s + 2])
        nëse l == 3:
            a = s + 1
            përderisa nen(a, s + n):
                sposto(a)
                a = a + 3
        nëse n == 0:
            n = 1
        s = s + n + 1

funksioni siguro(d):
    nëse d > GRUMBULL:
        kthe gabim(10)
    nëse nen(HE, HP + d):
        pastrim()
        nëse nen(HE, HP + d):
            kthe gabim(10)
    kthe 1

funksioni merr(lloji, n):
    p = HP
    kujtesa[p] = bose(majt(lloji, 13), n)
    nëse n == 0:
        n = 1
    HP = HP + n + 1
    kthe p

funksioni shty(t, h, l):
    kujtesa[KU] = t
    kujtesa[KU + 1] = h
    kujtesa[KU + 2] = l
    KU = KU + 3
    nëse nen(kujtesa[P + 11], KU):
        gabim(9)

funksioni lista_re(n):
    c = n
    nëse c < 4:
        c = 4
    c = c * 3
    nëse c > GRUMBULL ose n > 1000:
        kthe gabim(10)
    nëse siguro(c + 4):
        b = merr(3, c)
        mbush(b + 1, c, 0)
        l = merr(2, 2)
        kujtesa[l + 1] = 0
        kujtesa[l + 2] = b
        kthe l
    kthe 0

# ==================== 4. Vlerat si tekst ====================
funksioni vendos_t(t):
    n = gjat(t)
    për i në rangu(n):
        vendos(kujtesa[t + i + 1])

funksioni gjat(t):
    kthe bdhe(kujtesa[t], 8191)

funksioni vendos_vlere(a, brenda):
    t = bdhe(kujtesa[a], 7)
    nëse t < 2:
        kthe vendos_t("Asgjë")
    nëse t == 2:
        nëse kujtesa[a + 1]:
            kthe vendos_t("Vërtetë")
        kthe vendos_t("Gabuar")
    nëse t == 3:
        kthe vendos_numer(a, 9, 6)
    l = kujtesa[a + 1]
    nëse t == 4:
        nëse brenda:
            vendos(34)
        vendos_t(l)
        nëse brenda:
            vendos(34)
        kthe
    vendos(91)
    n = kujtesa[l + 1]
    a = kujtesa[l + 2] + 1
    nëse brenda < 6:
        për i në rangu(n):
            nëse i:
                vendos(44)
                vendos(32)
            vendos_vlere(a, brenda + 1)
            a = a + 3
    vendos(93)

funksioni tekst_nga_tb():
    nëse siguro(TG + 2):
        p = merr(1, TG)
        kopjo(TB, p + 1, TG)
        kthe p
    kthe 0

# ==================== 5. Dritarja e një programi ====================
NDRYSHOI = 1
SFK = 0

# Çdo program vizaton në fletën e vet. Vatra pastaj e vë atë në dritare
funksioni fleta():
    kujtesa[G_TE] = 16 + kujtesa[P + 126]
    kujtesa[P + 61] = bose(kujtesa[P + 61], 1)

funksioni rresht_i_ri():
    kujtesa[P + 30] = 0
    y = kujtesa[P + 31] + 1
    n = pjeso(kujtesa[P + 116] - 12, 19)
    nëse y >= n:
        kujtesa[G_N] = 19
        kujtesa[G_C] = SFK
        porosi(11)
        y = n - 1
    kujtesa[P + 31] = y

# Shkruan TB në dritare. Fjalët që nuk zënë kalojnë në rreshtin tjetër
funksioni shfaq_tb(c):
    k = djat(kujtesa[P + 115] - 16, 3)
    i = 0
    përderisa i < TG:
        n = TG - i
        v = k - kujtesa[P + 30]
        nëse n > v:
            j = v
            përderisa j > 0 dhe kujtesa[TB + i + j] != 32:
                j = j - 1
            nëse j < 1:
                nëse kujtesa[P + 30]:
                    rresht_i_ri()
                    vazhdo
                j = v
            n = j
        kujtesa[G_FONT] = MONO
        shkruaj_n(kujtesa[P + 30] * 8 + 8, kujtesa[P + 31] * 19 + 21, TB + i, n, c)
        kujtesa[P + 30] = kujtesa[P + 30] + n
        i = i + n
        nëse i < TG:
            rresht_i_ri()
            nëse kujtesa[TB + i] == 32:
                i = i + 1

funksioni rripi_i_tekstit():
    drejt(0, 400, 400, 36, xFFF_ZI)

# Te programet që vizatojnë, teksti del në një rrip poshtë
funksioni shfaq():
    fleta()
    nëse kujtesa[P + 9]:
        rripi_i_tekstit()
        kujtesa[G_FONT] = MONO
        shkruaj_n(10, 423, TB, TG, -1)
    përndryshe:
        SFK = C_SF
        shfaq_tb(C_TE)
        rresht_i_ri()

funksioni shfaq_hyrjen():
    fleta()
    n = kujtesa[P + 32]
    y = 423
    c = C_VERDHE
    nëse kujtesa[P + 9]:
        rripi_i_tekstit()
    përndryshe:
        y = kujtesa[P + 31] * 19 + 21
        drejt(0, y - 15, kujtesa[P + 115], 20, C_FU)
        c = C_TH
    shkruaj(10, y, ">", c, MONO)
    kujtesa[G_FONT] = MONO
    shkruaj_n(26, y, P + 73, n, c)
    drejt(27 + n * 8, y - 12, 2, 16, c)

# ==================== 6. Makina e Fillo-s ====================
A = 0
NA = 0
REZ = 0

funksioni operand():
    PC = PC + 1
    kthe kujtesa[PC - 1]

funksioni e_vertete(a):
    t = bdhe(kujtesa[a], 7)
    nëse t < 2:
        kthe 0
    nëse t == 4:
        kthe gjat(kujtesa[a + 1])
    nëse t == 5:
        kthe kujtesa[kujtesa[a + 1] + 1]
    kthe kujtesa[a + 1]

funksioni njesoj(a, b):
    t = kujtesa[a]
    nëse t != kujtesa[b]:
        kthe nen(t, 2) dhe nen(kujtesa[b], 2)
    t = bdhe(t, 7)
    nëse t < 2:
        kthe 1
    x = kujtesa[a + 1]
    y = kujtesa[b + 1]
    nëse t < 4:
        kthe x == y dhe kujtesa[a + 2] == kujtesa[b + 2]
    nëse t == 4:
        n = gjat(x)
        nëse n != gjat(y):
            kthe 0
        për i në rangu(n):
            nëse kujtesa[x + i + 1] != kujtesa[y + i + 1]:
                kthe 0
        kthe 1
    n = kujtesa[x + 1]
    nëse n != kujtesa[y + 1]:
        kthe 0
    x = kujtesa[x + 2] + 1
    y = kujtesa[y + 2] + 1
    përsërit n herë:
        nëse jo njesoj(x, y):
            kthe 0
        x = x + 3
        y = y + 3
    kthe 1

funksioni rez(t, h, l):
    kujtesa[KU - 6] = t
    kujtesa[KU - 5] = h
    kujtesa[KU - 4] = l
    KU = KU - 3

# A është teksti a para tekstit b? -1, 0 ose 1
funksioni krahaso(a, b):
    n = gjat(a)
    m = gjat(b)
    i = 1
    përderisa i <= n dhe i <= m:
        d = kujtesa[a + i] - kujtesa[b + i]
        nëse d:
            kthe d
        i = i + 1
    kthe n - m

funksioni lidh():
    n = gjat(kujtesa[KU - 5])
    m = gjat(kujtesa[KU - 2])
    nëse siguro(n + m + 2):
        p = merr(1, n + m)
        kopjo(kujtesa[KU - 5] + 1, p + 1, n)
        kopjo(kujtesa[KU - 2] + 1, p + 1 + n, m)
        rez(4, p, 0)

funksioni perserit_tekst():
    nëse kujtesa[KU - 6] == 4:
        h = n_plote(KU - 3)
        s = 5
    përndryshe:
        h = n_plote(KU - 6)
        s = 2
    nëse h < 0:
        h = 0
    n = gjat(kujtesa[KU - s])
    nëse h > 800 ose n * h > 1600:
        kthe gabim(10)
    nëse siguro(n * h + 2):
        p = merr(1, n * h)
        a = p + 1
        përsërit h herë:
            kopjo(kujtesa[KU - s] + 1, a, n)
            a = a + n
        rez(4, p, 0)

funksioni lidh_lista():
    n = kujtesa[kujtesa[KU - 5] + 1]
    m = kujtesa[kujtesa[KU - 2] + 1]
    l = lista_re(n + m)
    nëse l:
        b = kujtesa[l + 2] + 1
        kopjo(kujtesa[kujtesa[KU - 5] + 2] + 1, b, n * 3)
        kopjo(kujtesa[kujtesa[KU - 2] + 2] + 1, b + n * 3, m * 3)
        kujtesa[l + 1] = n + m
        rez(5, l, 0)

funksioni permban():
    a = KU - 6
    nëse kujtesa[KU - 3] == 4:
        TG = 0
        vendos_vlere(a, 0)
        t = kujtesa[KU - 2]
        n = gjat(t)
        i = 0
        përderisa i + TG <= n:
            j = 0
            përderisa j < TG dhe kujtesa[t + 1 + i + j] == kujtesa[TB + j]:
                j = j + 1
            nëse j == TG:
                kthe rez(2, 1, 0)
            i = i + 1
        kthe rez(2, 0, 0)
    nëse kujtesa[KU - 3] != 5:
        kthe gabim(2)
    l = kujtesa[KU - 2]
    n = kujtesa[l + 1]
    b = kujtesa[l + 2] + 1
    përsërit n herë:
        nëse njesoj(a, b):
            kthe rez(2, 1, 0)
        b = b + 3
    rez(2, 0, 0)

funksioni o_dy():
    v = operand()
    ta = bdhe(kujtesa[KU - 6], 7)
    tb = bdhe(kujtesa[KU - 3], 7)
    nëse v == 7:
        kthe rez(2, njesoj(KU - 6, KU - 3), 0)
    nëse v == 8:
        kthe rez(2, 1 - njesoj(KU - 6, KU - 3), 0)
    nëse v == 13:
        kthe permban()
    nëse ta != 3 ose tb != 3:
        nëse v == 0:
            nëse ta == 4 dhe tb == 4:
                kthe lidh()
            nëse ta == 5 dhe tb == 5:
                kthe lidh_lista()
            nëse ta == 4 ose tb == 4:
                kthe gabim(6)
        nëse v == 2 dhe (ta == 4 dhe tb == 3 ose ta == 3 dhe tb == 4):
            kthe perserit_tekst()
        nëse v > 8 dhe (ta == 4 ose tb == 4):
            nëse ta != tb:
                kthe gabim(12)
            d = krahaso(kujtesa[KU - 5], kujtesa[KU - 2])
            nëse v == 9:
                kthe rez(2, d < 0, 0)
            nëse v == 10:
                kthe rez(2, d > 0, 0)
            nëse v == 11:
                kthe rez(2, d <= 0, 0)
            kthe rez(2, d >= 0, 0)
        kthe gabim(1)
    a = KU - 6
    b = KU - 3
    nëse v > 8:
        d = n_krahaso(a, b)
        nëse v == 9:
            kthe rez(2, d < 0, 0)
        nëse v == 10:
            kthe rez(2, d > 0, 0)
        nëse v == 11:
            kthe rez(2, d <= 0, 0)
        kthe rez(2, d >= 0, 0)
    KU = b
    nëse v == 0:
        kthe n_mbledh(a, b, a)
    nëse v == 1:
        kthe n_zbrit(a, b, a)
    nëse v == 2:
        kthe n_shumezo(a, b, a)
    nëse v == 3:
        kthe n_pjesto(a, b, a)
    nëse v == 4:
        kthe n_mbetje(a, b, a)
    nëse v == 5:
        kthe n_heresi(a, b, a)
    n_fuqi(a, b, a)

funksioni o_mbaro():
    PC = PC - 1
    kujtesa[P] = 4
    NDAL = 1
    NDRYSHOI = 1

funksioni o_rreshti():
    kujtesa[P + 5] = operand()

funksioni o_numer():
    shty(kujtesa[PC], kujtesa[PC + 1], kujtesa[PC + 2])
    PC = PC + 3

funksioni o_tekst():
    shty(4, operand(), 0)

funksioni o_po_jo():
    shty(2, operand(), 0)

funksioni o_asgje():
    shty(1, 0, 0)

funksioni o_hidh():
    KU = KU - 3

funksioni lexo_nga(a):
    nëse kujtesa[a] == 0:
        kthe gabim(7)
    shty(kujtesa[a], kujtesa[a + 1], kujtesa[a + 2])

funksioni shkruaj_te(a):
    KU = KU - 3
    kujtesa[a] = kujtesa[KU]
    kujtesa[a + 1] = kujtesa[KU + 1]
    kujtesa[a + 2] = kujtesa[KU + 2]

funksioni o_lexo():
    lexo_nga(BA + operand())

funksioni o_lexo_p():
    lexo_nga(kujtesa[P + 10] + operand())

funksioni o_shkruaj():
    shkruaj_te(BA + operand())

funksioni o_shkruaj_p():
    shkruaj_te(kujtesa[P + 10] + operand())

funksioni o_liste():
    n = operand()
    l = lista_re(n)
    nëse l:
        m = n * 3
        kopjo(KU - m, kujtesa[l + 2] + 1, m)
        kujtesa[l + 1] = n
        KU = KU - m
        shty(5, l, 0)

funksioni o_madhesia():
    n_nga(kujtesa[kujtesa[KU - 2] + 1], KU - 3)

funksioni o_formati():
    n = operand() * 3
    TG = 0
    a = KU - n
    përderisa nen(a, KU):
        vendos_vlere(a, 0)
        a = a + 3
    p = tekst_nga_tb()
    nëse p:
        KU = KU - n
        shty(4, p, 0)

# Vendi i një gjëje në listë. n është gjatësia
funksioni vendi(a, n):
    nëse bdhe(kujtesa[a], 7) != 3:
        kthe gabim(1)
    i = n_plote(a)
    f = mbetja
    nëse i < 0:
        i = i + n
    nëse f ose i < 0 ose i >= n:
        kthe gabim(4)
    kthe i

funksioni o_gjeja():
    l = kujtesa[KU - 5]
    nëse kujtesa[KU - 6] == 4:
        i = vendi(KU - 3, gjat(l))
        k = kujtesa[l + 1 + i]
        nëse NDAL == 0 dhe siguro(3):
            p = merr(1, 1)
            kujtesa[p + 1] = k
            rez(4, p, 0)
        kthe
    nëse kujtesa[KU - 6] != 5:
        kthe gabim(2)
    i = vendi(KU - 3, kujtesa[l + 1])
    a = kujtesa[l + 2] + 1 + i * 3
    rez(kujtesa[a], kujtesa[a + 1], kujtesa[a + 2])

funksioni o_ndrysho():
    nëse kujtesa[KU - 9] != 5:
        kthe gabim(2)
    l = kujtesa[KU - 8]
    i = vendi(KU - 6, kujtesa[l + 1])
    nëse NDAL == 0:
        kopjo(KU - 3, kujtesa[l + 2] + 1 + i * 3, 3)
        KU = KU - 9

funksioni o_jo():
    r = e_vertete(KU - 3) == 0
    KU = KU - 3
    shty(2, r, 0)

funksioni o_duhet_numer():
    nëse bdhe(kujtesa[KU - 3], 7) != 3:
        gabim(1)

funksioni o_duhet_liste():
    nëse kujtesa[KU - 3] != 5:
        kthe gabim(2)
    n = kujtesa[kujtesa[KU - 2] + 1]
    l = lista_re(n)
    nëse l:
        kopjo(kujtesa[kujtesa[KU - 2] + 2] + 1, kujtesa[l + 2] + 1, n * 3)
        kujtesa[l + 1] = n
        kujtesa[KU - 2] = l

funksioni o_brenda():
    r = 0
    nëse kujtesa[KU - 2]:
        r = n_krahaso(KU - 9, KU - 6)
        nëse bdhe(kujtesa[KU - 3], 8):
            r = r > 0
        përndryshe:
            r = r < 0
    KU = KU - 9
    shty(2, r, 0)

funksioni o_kerce():
    PC = kujtesa[PC]

funksioni o_kerce_jo():
    KU = KU - 3
    nëse e_vertete(KU):
        PC = PC + 1
    përndryshe:
        PC = kujtesa[PC]

funksioni o_mbaj_jo():
    nëse e_vertete(KU - 3):
        PC = PC + 1
        KU = KU - 3
    përndryshe:
        PC = kujtesa[PC]

funksioni o_mbaj_po():
    nëse e_vertete(KU - 3):
        PC = kujtesa[PC]
    përndryshe:
        PC = PC + 1
        KU = KU - 3

funksioni o_thirr():
    nëse jo nen(KT + 2, kujtesa[P + 11] + THELLE):
        kthe gabim(9)
    kujtesa[KT] = PC + 3
    kujtesa[KT + 1] = BA
    KT = KT + 2
    BA = KU - kujtesa[PC + 1]
    f = BA + kujtesa[PC + 2]
    nëse nen(kujtesa[P + 11], f + 30):
        kthe gabim(9)
    mbush(KU, f - KU, 0)
    KU = f
    PC = kujtesa[PC]

funksioni o_kthe():
    kopjo(KU - 3, BA, 3)
    KU = BA + 3
    KT = KT - 2
    PC = kujtesa[KT]
    BA = kujtesa[KT + 1]

funksioni o_komande():
    i = kujtesa[PC]
    NA = kujtesa[PC + 1]
    PC = PC + 2
    A = KU - NA * 3
    REZ = 0
    thirr(kujtesa[KOM + i])
    nëse jo REZ:
        jep(1, 0, 0)

# Përgjigjja është gati te A
funksioni jep_a():
    REZ = 1
    KU = A + 3

funksioni jep_n(i):
    n_nga(i, A)
    jep_a()

funksioni jep(t, h, l):
    KU = A
    REZ = 1
    shty(t, h, l)

# ==================== 7. Komandat ====================
funksioni arg(i):
    a = A + i * 3
    nëse bdhe(kujtesa[a], 7) != 3:
        kthe gabim(1)
    kthe n_plote(a)

# Një vend në fletë, me tetë hapa për çdo pikë
funksioni p8(i):
    a = A + i * 3
    nëse bdhe(kujtesa[a], 7) != 3:
        kthe gabim(1)
    kthe ngushte(a)

funksioni ngushte(a):
    h = n_shkalle(a, 3)
    nëse h > 16000:
        kthe 16000
    nëse h < -16000:
        kthe -16000
    kthe h

funksioni k_printo():
    TG = 0
    për i në rangu(NA):
        nëse i:
            vendos(32)
        vendos_vlere(A + i * 3, 0)
    për i në rangu(TG):
        kujtesa[REGJISTRI] = kujtesa[TB + i]
    kujtesa[REGJISTRI] = 10
    shfaq()

funksioni k_pyet():
    TG = 0
    vendos_vlere(A, 0)
    shfaq()
    kujtesa[P + 32] = 0
    nëse jo kujtesa[P + 9]:
        shfaq_hyrjen()
    kujtesa[P] = 3
    KU = A
    REZ = 1
    NDAL = 1

funksioni k_numer():
    t = bdhe(kujtesa[A], 7)
    nëse t == 3:
        kthe jep_a()
    nëse t == 2:
        kthe jep_n(kujtesa[A + 1])
    nëse t < 2:
        kthe jep_n(0)
    nëse t == 5:
        kthe gabim(5)
    t = kujtesa[A + 1] + 1
    n = gjat(t - 1)
    përderisa n dhe kujtesa[t] == 32:
        t = t + 1
        n = n - 1
    përderisa n dhe kujtesa[t + n - 1] == 32:
        n = n - 1
    m = 0
    nëse n dhe kujtesa[t] == 45:
        m = 1
        t = t + 1
        n = n - 1
    për i në rangu(n):
        nëse kujtesa[t + i] == 44:
            kujtesa[t + i] = 46
    nëse n == 0 ose n_lexo(t, n, A) != n:
        kthe gabim(5)
    nëse m:
        n_ktheje(A)
    jep_a()

funksioni k_tekst():
    TG = 0
    vendos_vlere(A, 0)
    p = tekst_nga_tb()
    nëse p:
        jep(4, p, 0)

funksioni k_rangu():
    # Gjithmonë tri vlera: nga, deri dhe hapi
    për i në rangu(NA):
        arg(i)
    nëse NDAL:
        kthe
    nëse NA < 2:
        n_kopjo(A, A + 3)
        n_zero(A)
    nëse NA < 3:
        n_kopjo(N_NJE, A + 6)
    KU = A + 9
    nëse kujtesa[A + 7] == 0:
        kthe
    n_zbrit(A + 3, A, NT5)
    n_pjesto(NT5, A + 6, NT5)
    n = n_plote(NT5) + (mbetja != 0)
    nëse n < 0 ose bdhe(kujtesa[NT5], 8):
        n = 0
    l = lista_re(n)
    nëse l:
        kujtesa[l + 1] = n
        a = kujtesa[l + 2] + 1
        përsërit n herë:
            n_kopjo(A, a)
            n_mbledh(A, A + 6, A)
            a = a + 3
        jep(5, l, 0)

funksioni k_gjatesia():
    nëse kujtesa[A] == 5:
        kthe jep_n(kujtesa[kujtesa[A + 1] + 1])
    TG = 0
    nëse kujtesa[A] == 4:
        TG = gjat(kujtesa[A + 1])
    përndryshe:
        vendos_vlere(A, 0)
    jep_n(TG)

funksioni k_shto():
    nëse kujtesa[A] != 5:
        kthe gabim(2)
    l = kujtesa[A + 1]
    n = kujtesa[l + 1]
    c = gjat(kujtesa[l + 2])
    nëse n * 3 >= c:
        nëse jo siguro(c + c + 1):
            kthe
        l = kujtesa[A + 1]
        b = merr(3, c + c)
        mbush(b + 1, c + c, 0)
        kopjo(kujtesa[l + 2] + 1, b + 1, c)
        kujtesa[l + 2] = b
    kopjo(A + 3, kujtesa[l + 2] + 1 + n * 3, 3)
    kujtesa[l + 1] = n + 1

funksioni k_hiq():
    nëse kujtesa[A] != 5:
        kthe gabim(2)
    l = kujtesa[A + 1]
    n = kujtesa[l + 1]
    i = vendi(A + 3, n)
    nëse NDAL:
        kthe
    a = kujtesa[l + 2] + 1 + i * 3
    x = kujtesa[a]
    y = kujtesa[a + 1]
    z = kujtesa[a + 2]
    kopjo(a + 3, a, (n - i - 1) * 3)
    kujtesa[kujtesa[l + 2] + n * 3 - 2] = 0
    kujtesa[l + 1] = n - 1
    jep(x, y, z)

funksioni k_rastesi():
    a = arg(0)
    b = arg(1)
    nëse b < a:
        c = a
        a = b
        b = c
    jep_n(a + lart(kujtesa[RASTI], b - a + 1))

funksioni k_rrumbullako():
    arg(0)
    n_rrumbullako(A, A)
    jep_a()

funksioni k_rrenje():
    arg(0)
    n_rrenje(A, A)
    jep_a()

funksioni k_sin():
    arg(0)
    n_sin(A, A)
    jep_a()

funksioni k_cos():
    arg(0)
    n_cos(A, A)
    jep_a()

funksioni k_prit():
    arg(0)
    n_shumezo(A, N_60, A)
    n = n_plote(A)
    nëse n < 1:
        n = 1
    kujtesa[P + 19] = kujtesa[ORA] + n
    nëse NDAL == 0:
        kujtesa[P] = 2
    jep(1, 0, 0)
    NDAL = 1

funksioni k_koha():
    n_nga(kujtesa[P + 20], A)
    n_nga(kujtesa[P + 21], NT5)
    n_pjesto(NT5, N_60, NT5)
    n_mbledh(A, NT5, A)
    jep_a()

# Krahason tekstin e programit me një fjalë, pa u shqetësuar për ë dhe ç
funksioni eshte(t, f):
    n = gjat(t)
    nëse n != gjat(f):
        kthe 0
    për i në rangu(1, n + 1):
        k = kujtesa[t + i]
        nëse k == 128:
            k = 101
        nëse k == 129:
            k = 99
        nëse k > 64 dhe k < 91:
            k = k + 32
        nëse k != kujtesa[f + i]:
            kthe 0
    kthe 1

funksioni k_shtypur():
    nëse kujtesa[A] != 4 ose P != AKTIV:
        kthe jep(2, 0, 0)
    t = kujtesa[A + 1]
    m = 0
    nëse eshte(t, "majtas"):
        m = 1
    nëse eshte(t, "djathtas"):
        m = 2
    nëse eshte(t, "lart"):
        m = 4
    nëse eshte(t, "poshte"):
        m = 8
    nëse eshte(t, "hapesire"):
        m = 16
    nëse m:
        kthe jep(2, bdhe(kujtesa[SHTYPUR], m) != 0, 0)
    jep(2, gjat(t) == 1 dhe kujtesa[SHKRONJA_S] == kujtesa[t + 1], 0)

VT = hapesire(3)

funksioni vija8(x, y, a, b, c):
    vere(x, y, a, b)
    kujtesa[G_C] = c
    porosi(6)

funksioni k_ec():
    arg(0)
    nëse NDAL:
        kthe
    fleta()
    x = 1600 + ngushte(P + 64)
    y = 1600 - ngushte(P + 67)
    n_sin(P + 70, VT)
    n_shumezo(A, VT, VT)
    n_mbledh(P + 64, VT, P + 64)
    n_cos(P + 70, VT)
    n_shumezo(A, VT, VT)
    n_mbledh(P + 67, VT, P + 67)
    nëse NDAL == 0 dhe kujtesa[P + 8]:
        kujtesa[G_R] = kujtesa[P + 23]
        vija8(x, y, 1600 + ngushte(P + 64), 1600 - ngushte(P + 67), kujtesa[P + 22])

funksioni k_djathtas():
    arg(0)
    n_mbledh(P + 70, A, VT)
    n_mbetje(VT, N_360, P + 70)

funksioni k_majtas():
    arg(0)
    n_zbrit(P + 70, A, VT)
    n_mbetje(VT, N_360, P + 70)

funksioni k_shko():
    arg(0)
    arg(1)
    kopjo(A, P + 64, 6)

funksioni k_ngri():
    kujtesa[P + 8] = 0

funksioni k_ul():
    kujtesa[P + 8] = 1

funksioni ngj(r, g, b):
    kthe bose(bose(majt(djat(r, 3), 11), majt(djat(g, 2), 5)), djat(b, 3))

funksioni ngjyra_e(a):
    nëse bdhe(kujtesa[a], 7) == 3:
        # Një numër është një kënd në rrethin e ngjyrave
        s = pjeso(mbetje(n_plote(a), 360), 60)
        u = 34 + pjeso(177 * mbetja, 60)
        d = 245 - u
        nëse s == 0:
            kthe ngj(211, u, 34)
        nëse s == 1:
            kthe ngj(d, 211, 34)
        nëse s == 2:
            kthe ngj(34, 211, u)
        nëse s == 3:
            kthe ngj(34, d, 211)
        nëse s == 4:
            kthe ngj(u, 34, 211)
        kthe ngj(211, 34, d)
    nëse kujtesa[a] == 4:
        t = kujtesa[a + 1]
        për i në rangu(12):
            nëse eshte(t, kujtesa[NGJYRAT + i]):
                kthe kujtesa[NGJYRAT_F + i]
    kthe gabim(8)

funksioni k_ngjyra():
    kujtesa[P + 22] = ngjyra_e(A)

funksioni k_trashesia():
    h = p8(0)
    nëse h < 4:
        h = 4
    kujtesa[P + 23] = h

funksioni k_rreth():
    x = p8(0)
    y = p8(1)
    r = p8(2)
    nëse NDAL:
        kthe
    fleta()
    nëse r < 0:
        r = -r
    kujtesa[G_X] = 1600 + x
    kujtesa[G_Y] = 1600 - y
    kujtesa[G_R] = r
    kujtesa[G_C] = kujtesa[P + 22]
    porosi(5)

funksioni k_drejtkendesh():
    x = 1604 + p8(0)
    y = 1604 - p8(1)
    gj = sar(p8(2), 1)
    la = sar(p8(3), 1)
    nëse NDAL:
        kthe
    fleta()
    a = sar(x - gj, 3)
    b = sar(x + gj, 3)
    c = sar(y - la, 3)
    d = sar(y + la, 3)
    nëse b == a:
        b = a + 1
    nëse d == c:
        d = c + 1
    drejt(a, c, b - a, d - c, kujtesa[P + 22])

funksioni k_vije():
    a = 1600 + p8(0)
    b = 1600 - p8(1)
    c = 1600 + p8(2)
    d = 1600 - p8(3)
    nëse NDAL:
        kthe
    fleta()
    kujtesa[G_R] = kujtesa[P + 23]
    vija8(a, b, c, d, kujtesa[P + 22])

funksioni k_etikete():
    TG = 0
    vendos_vlere(A, 0)
    x = arg(1)
    y = arg(2)
    m = 24
    nëse NA > 3:
        m = arg(3)
    nëse NDAL:
        kthe
    fleta()
    kujtesa[G_FONT] = majt(m, 2) + 1
    shkruaj_n(200 + x, 200 - y, TB, TG, kujtesa[P + 22])

funksioni k_pastro():
    c = -1
    nëse NA:
        c = ngjyra_e(A)
    nëse NDAL:
        kthe
    fleta()
    drejt(0, 0, 400, 400, c)

funksioni pjestim(a, b):
    s = 0
    nëse a < 0:
        s = 1
        a = -a
    nëse b < 0:
        s = 1 - s
        b = -b
    q = pjeso(a, b)
    nëse s:
        nëse mbetja:
            q = q + 1
        q = -q
    kthe q

funksioni mbetje(a, b):
    r = a - pjestim(a, b) * b
    mbetja = r
    kthe r

# ==================== 8. Programet ====================
funksioni hyr(p):
    P = p
    PC = kujtesa[p + 1]
    KU = kujtesa[p + 2]
    BA = kujtesa[p + 3]
    KT = kujtesa[p + 4]
    HP = kujtesa[p + 7]
    HF = kujtesa[p + 6]
    HE = HF + GRUMBULL
    HT = kujtesa[p + 12]
    NDAL = 0

funksioni dil():
    kujtesa[P + 1] = PC
    kujtesa[P + 2] = KU
    kujtesa[P + 3] = BA
    kujtesa[P + 4] = KT
    kujtesa[P + 7] = HP
    kujtesa[P + 6] = HF
    kujtesa[P + 12] = HT

funksioni ekzekuto(n):
    m = n
    përderisa n dhe NDAL == 0:
        PC = PC + 1
        thirr(kujtesa[OPS + kujtesa[PC - 1]])
        n = n - 1
    m = djat(m - n + 8, 4)
    kujtesa[P + 122] = kujtesa[P + 122] + m
    PUNA = PUNA + m
    nëse kujtesa[P] == 5:
        trego_gabimin("Programi u ndal")

PUNA = 0

# Programi ka gabuar. Vetëm ai ndalet, të tjerët vazhdojnë
funksioni trego_gabimin(t):
    NDRYSHOI = 1
    fleta()
    SFK = xGABIM
    drejt(0, 0, kujtesa[P + 115], kujtesa[P + 116], SFK)
    kujtesa[P + 30] = 0
    kujtesa[P + 31] = 0
    TG = 0
    vendos_t(t)
    shfaq_tb(C_VERDHE)
    rresht_i_ri()
    rresht_i_ri()
    TG = 0
    vendos_t(kujtesa[GABIMET + kujtesa[P + 29]])
    shfaq_tb(-1)
    rresht_i_ri()
    TG = 0
    vendos_t("Rreshti ")
    vendos_plote(kujtesa[P + 5])
    për i në rangu(TG):
        kujtesa[REGJISTRI] = kujtesa[TB + i]
    kujtesa[REGJISTRI] = 10
    shfaq_tb(-1)
    rresht_i_ri()
    rresht_i_ri()
    TG = 0
    vendos_t("Kliko këtu për ta ndrequr")
    shfaq_tb(C_QIELL)

RADHA = hapesire(12)
HAPUR = 0
AKTIV = 0
VENDI_I = 0
SA = 0
LAJMI = 0
LAJMI_ORA = 0

# ==================== 9. Disku ====================
# Tre pjesët e para mbajnë listën e skedarëve, me nga 32 fjalë për secilin:
# shenja, gjatësia, titulli (14 fjalë) dhe ikona (16 fjalë)
DREJ = hapesire(768)

funksioni disku(pjesa_d, a, k):
    kujtesa[DISKU_P] = pjesa_d
    kujtesa[DISKU_A] = a
    kujtesa[DISKU] = k

funksioni lexo_drejtorine():
    për i në rangu(3):
        disku(i, DREJ + majt(i, 8), 1)
    SA = 0
    përderisa SA < 24 dhe kujtesa[DREJ + majt(SA, 5)]:
        SA = SA + 1

funksioni ruaj_drejtorine():
    për i në rangu(3):
        disku(i, DREJ + majt(i, 8), 2)

funksioni pjesa_e(i):
    kthe 4 + majt(djat(kujtesa[DREJ + majt(i, 5)], 2), 3)

funksioni lexo_skedarin(i, a):
    q = pjesa_e(i)
    n = kujtesa[DREJ + majt(i, 5) + 1]
    për j në rangu(8):
        nëse majt(j, 8) < n:
            disku(q + j, a + majt(j, 8), 1)

# ==================== 10. Përkthyesi i Fillo-s ====================
# Lexon tekstin e programit shkronjë pas shkronje dhe shkruan udhëzimet e vogla të pjesës 6
BUR = 0
GJB = 0
POZ = 0
RR = 0
THJ = 0
FR = 0
PRJ = 0
IN = 0
INDT = hapesire(14)
L = 0
LV = 0
LD = 0
LT = 0
LNUM = hapesire(3)
LP = 0
LN = 0
LR = 0
KERR = 0
KRR = 0
EM = 0
NEM = 0
NFU = 0
NFX = 0
OUT = 0
OUT_F = 0
GS = 0
LS = 0
NEF = 0
CIK = 0
LST = 0
LSK = 0
FUNDI = 0
FLAMUJ = 0
QM = 0
ST = 0
SV = 0
RU = hapesire(39)

funksioni gk(k):
    nëse KERR == 0:
        KERR = k
        KRR = LR
    L = 0
    kthe 0

funksioni kar(i):
    nëse i < GJB:
        kthe kujtesa[BUR + i]
    kthe 0

funksioni ulet(k):
    nëse k > 64 dhe k < 91:
        kthe k + 32
    nëse k == 128 ose k == 130:
        kthe 101
    nëse k == 129 ose k == 131:
        kthe 99
    kthe k

funksioni shifer(k):
    kthe k > 47 dhe k < 58

funksioni shkronje(k):
    kthe k > 96 dhe k < 123 ose k > 64 dhe k < 91 ose k == 95 ose k > 127 dhe k < 132

# Çdo emër shkruhet një herë në tabelë: vendi, gjatësia, shuma, shenjat, vendi i përbashkët, vendi brenda, funksioni
funksioni fjala(a, n):
    h = n
    për i në rangu(n):
        h = majt(h, 5) - h + ulet(kujtesa[a + i])
    e = EM
    për i në rangu(NEM):
        nëse kujtesa[e + 2] == h dhe kujtesa[e + 1] == n:
            b = kujtesa[e]
            j = 0
            përderisa j < n dhe ulet(kujtesa[a + j]) == ulet(kujtesa[b + j]):
                j = j + 1
            nëse j == n:
                kthe i
        e = e + 8
    nëse NEM > 149:
        kthe gk(25)
    mbush(e, 8, 0)
    kujtesa[e] = a
    kujtesa[e + 1] = n
    kujtesa[e + 2] = h
    NEM = NEM + 1
    kthe NEM - 1

funksioni l_numer():
    POZ = POZ + n_lexo(BUR + POZ, GJB - POZ, LNUM)
    L = 4
    LT = kujtesa[LNUM]
    LV = kujtesa[LNUM + 1]
    LD = kujtesa[LNUM + 2]

funksioni l_tekst(lloji):
    m = kar(POZ)
    POZ = POZ + 1
    LP = BUR + POZ
    n = 0
    përderisa kar(POZ) != m:
        nëse kar(POZ) == 0 ose kar(POZ) == 10:
            kthe gk(18)
        POZ = POZ + 1
        n = n + 1
    POZ = POZ + 1
    LN = n
    L = lloji

# Llojet e copave: 0 fund, 1 rresht, 2 djathtas, 3 majtas, 4 numër, 5 tekst, 6 tekst me vlera, 7 emër, 8 shenjë
funksioni tjetra():
    nëse KERR:
        L = 0
        kthe
    nëse PRJ:
        PRJ = PRJ - 1
        L = 3
        kthe
    përderisa 1:
        k = kar(POZ)
        nëse FR dhe THJ == 0:
            n = 0
            përderisa k == 32:
                n = n + 1
                POZ = POZ + 1
                k = kar(POZ)
            FR = 0
            nëse k dhe k != 10 dhe k != 35:
                m = kujtesa[INDT + IN]
                nëse n > m:
                    nëse IN > 11:
                        kthe gk(25)
                    IN = IN + 1
                    kujtesa[INDT + IN] = n
                    L = 2
                    LR = RR
                    kthe
                nëse n < m:
                    LR = RR
                    përderisa n < kujtesa[INDT + IN]:
                        IN = IN - 1
                        PRJ = PRJ + 1
                    nëse n != kujtesa[INDT + IN]:
                        kthe gk(16)
                    PRJ = PRJ - 1
                    L = 3
                    kthe
        nëse k == 0:
            nëse L > 3:
                L = 1
                kthe
            L = 0
            nëse IN:
                IN = IN - 1
                L = 3
            kthe
        nëse k == 10:
            POZ = POZ + 1
            LR = RR
            RR = RR + 1
            FR = 1
            nëse THJ == 0 dhe L > 3:
                L = 1
                kthe
            vazhdo
        nëse k == 32:
            POZ = POZ + 1
            vazhdo
        nëse k == 35:
            përderisa kar(POZ) dhe kar(POZ) != 10:
                POZ = POZ + 1
            vazhdo
        LR = RR
        nëse shifer(k):
            kthe l_numer()
        j = kar(POZ + 1)
        nëse k == 34 ose k == 39:
            kthe l_tekst(5)
        nëse (k == 102 ose k == 70) dhe (j == 34 ose j == 39):
            POZ = POZ + 1
            kthe l_tekst(6)
        nëse shkronje(k):
            n = POZ
            përderisa shkronje(kar(POZ)) ose shifer(kar(POZ)):
                POZ = POZ + 1
            LV = fjala(BUR + n, POZ - n)
            L = 7
            nëse KERR:
                L = 0
            kthe
        m = 0
        nëse j == 61 dhe (k == 61 ose k == 33 ose k == 60 ose k == 62 ose k == 43 ose k == 45 ose k == 42 ose k == 47):
            m = 256
        nëse j == k dhe (k == 42 ose k == 47):
            m = 512
        nëse m == 0:
            nëse k == 33 ose k < 37 ose k > 62 dhe k != 91 dhe k != 93 ose k == 38 ose k == 39 ose k == 59:
                kthe gk(19)
        përndryshe:
            POZ = POZ + 1
        POZ = POZ + 1
        nëse k == 40 ose k == 91:
            THJ = THJ + 1
        nëse (k == 41 ose k == 93) dhe THJ:
            THJ = THJ - 1
        L = 8
        LV = k + m
        kthe

funksioni ruaj_vendin(a):
    kujtesa[a] = POZ
    kujtesa[a + 1] = RR
    kujtesa[a + 2] = THJ
    kujtesa[a + 3] = FR
    kujtesa[a + 4] = PRJ
    kujtesa[a + 5] = IN
    kujtesa[a + 6] = L
    kujtesa[a + 7] = LV
    kujtesa[a + 8] = LD
    kujtesa[a + 9] = LP
    kujtesa[a + 10] = LN
    kujtesa[a + 11] = LR
    kujtesa[a + 12] = LT

funksioni kthe_vendin(a):
    POZ = kujtesa[a]
    RR = kujtesa[a + 1]
    THJ = kujtesa[a + 2]
    FR = kujtesa[a + 3]
    PRJ = kujtesa[a + 4]
    IN = kujtesa[a + 5]
    L = kujtesa[a + 6]
    LV = kujtesa[a + 7]
    LD = kujtesa[a + 8]
    LP = kujtesa[a + 9]
    LN = kujtesa[a + 10]
    LR = kujtesa[a + 11]
    LT = kujtesa[a + 12]
    nëse KERR:
        L = 0

funksioni shiko():
    ruaj_vendin(RU)
    tjetra()
    ST = L
    SV = LV
    kthe_vendin(RU)

funksioni shenja(s):
    kthe L == 8 dhe LV == s

funksioni eshte_f(f):
    kthe L == 7 dhe LV == f

funksioni duhet(s):
    nëse shenja(s):
        tjetra()
    përndryshe:
        gk(24)

funksioni em(w):
    nëse nen(OUT, OUT_F):
        kujtesa[OUT] = w
        OUT = OUT + 1
    përndryshe:
        gk(25)

funksioni em2(a, b):
    em(a)
    em(b)

funksioni em_num(t, h, l):
    em(2)
    em(t)
    em2(h, l)

# Vende që plotësohen në fund: tekstet dhe adresat e funksioneve
funksioni me_vone(lloji, a, n):
    nëse NFX > 199:
        kthe gk(25)
    f = EM + 1200 + majt(NFX, 2)
    kujtesa[f] = OUT
    kujtesa[f + 1] = lloji
    kujtesa[f + 2] = a
    kujtesa[f + 3] = n
    NFX = NFX + 1
    em(0)

funksioni vendi_i(f):
    e = EM + majt(f, 3)
    nëse NEF dhe bdhe(kujtesa[e + 3], 4):
        nëse kujtesa[e + 5] == 0:
            LS = LS + 1
            kujtesa[e + 5] = LS
        kthe (kujtesa[e + 5] - 1) * 3
    nëse kujtesa[e + 4] == 0:
        GS = GS + 1
        kujtesa[e + 4] = GS
    kthe (kujtesa[e + 4] - 1) * 3

funksioni brenda_e(f):
    kthe NEF dhe bdhe(kujtesa[EM + majt(f, 3) + 3], 4) != 0

funksioni ngarko(f):
    e = EM + majt(f, 3)
    nëse f > 46 dhe f < 59 dhe bdhe(kujtesa[e + 3], 1) == 0:
        em(3)
        kthe me_vone(1, kujtesa[e], kujtesa[e + 1])
    em2(8 - brenda_e(f), vendi_i(f))

funksioni ruaje(f):
    em2(10 - brenda_e(f), vendi_i(f))

# Emra të fshehur për përsëritjet
funksioni i_fshehur():
    nëse NEF:
        LS = LS + 1
        s = LS
    përndryshe:
        GS = GS + 1
        s = GS
    kthe (s - 1) * 3

funksioni ng_f(s):
    em2(8 - NEF, s)

funksioni ru_f(s):
    em2(10 - NEF, s)

funksioni thirrje(f, n):
    e = EM + majt(f, 3)
    j = kujtesa[e + 6]
    nëse j:
        j = EM + 2000 + majt(j - 1, 3)
        nëse n != kujtesa[j + 2]:
            kthe gk(22)
        em(25)
        me_vone(2, j, 0)
        em(n * 3)
        kthe me_vone(3, j, 0)
    k = f - 18
    nëse k < 0 ose k > 28:
        kthe gk(17)
    nëse n < kujtesa[MIN_V + k] ose n > kujtesa[MAX_V + k]:
        kthe gk(22)
    nëse k > 15:
        FLAMUJ = bose(FLAMUJ, 1)
    nëse k < 2:
        FLAMUJ = bose(FLAMUJ, 2)
    em(27)
    em2(k, n)

funksioni vlerat(mb):
    n = 0
    përderisa L dhe jo shenja(mb):
        shprehje(0)
        n = n + 1
        nëse shenja(44):
            tjetra()
        përndryshe:
            duhet(mb)
            kthe n
    duhet(mb)
    kthe n

# f"Tung {emri}": copat e tekstit dhe vlerat me radhë
funksioni formati():
    a = LP - BUR
    f = a + LN
    n = 0
    s = a
    i = a
    përderisa i < f dhe KERR == 0:
        nëse kar(i) == 123:
            j = i + 1
            përderisa j < f dhe kar(j) != 125 dhe kar(j) != 123:
                j = j + 1
            nëse j < f dhe kar(j) == 125:
                em(3)
                me_vone(1, BUR + s, i - s)
                p = POZ
                r = RR
                t = THJ
                g = GJB
                POZ = i + 1
                GJB = j
                THJ = 1
                L = 9
                tjetra()
                shprehje(0)
                nëse L != 1:
                    gk(21)
                POZ = p
                RR = r
                THJ = t
                GJB = g
                n = n + 2
                s = j + 1
                i = j
        i = i + 1
    em(3)
    me_vone(1, BUR + s, f - s)
    em2(13, n + 1)
    L = 6
    nëse KERR:
        L = 0

funksioni primar():
    FUNDI = 0
    nëse L == 4:
        em_num(LT, LV, LD)
        kthe tjetra()
    nëse L == 5:
        em(3)
        me_vone(1, LP, LN)
        kthe tjetra()
    nëse L == 6:
        formati()
        kthe tjetra()
    nëse shenja(40):
        tjetra()
        shprehje(0)
        duhet(41)
        FUNDI = 0
        kthe
    nëse shenja(91):
        tjetra()
        n = vlerat(93)
        em2(11, n)
        FUNDI = 0
        kthe
    nëse L != 7:
        kthe gk(20)
    f = LV
    nëse f < 18:
        nëse f < 15:
            kthe gk(21)
        nëse f == 17:
            em(5)
        përndryshe:
            em2(4, 16 - f)
        kthe tjetra()
    tjetra()
    nëse shenja(40):
        tjetra()
        n = vlerat(41)
        thirrje(f, n)
        FUNDI = 1
    përndryshe:
        ngarko(f)

funksioni pas():
    primar()
    përderisa L == 8 dhe (LV == 91 ose LV == 46):
        nëse LV == 91:
            tjetra()
            shprehje(0)
            duhet(93)
            em(14)
            FUNDI = 2
        përndryshe:
            tjetra()
            nëse L != 7:
                kthe gk(20)
            f = LV
            tjetra()
            duhet(40)
            n = vlerat(41)
            thirrje(f, n + 1)
            FUNDI = 1

funksioni njeshe():
    nëse shenja(45):
        tjetra()
        em_num(3, 0, 0)
        njeshe()
        em2(16, 1)
        FUNDI = 0
        kthe
    pas()
    nëse shenja(554):
        tjetra()
        njeshe()
        em2(16, 6)
        FUNDI = 0

# Numri i veprimit për këtë nivel, plus një
funksioni veprimi(n):
    nëse n == 3:
        nëse eshte_f(3):
            kthe 14
        nëse L != 8:
            kthe 0
        nëse LV == 317:
            kthe 8
        nëse LV == 289:
            kthe 9
        nëse LV == 60:
            kthe 10
        nëse LV == 62:
            kthe 11
        nëse LV == 316:
            kthe 12
        nëse LV == 318:
            kthe 13
        kthe 0
    nëse L != 8:
        kthe 0
    nëse n == 4:
        nëse LV == 43:
            kthe 1
        nëse LV == 45:
            kthe 2
        kthe 0
    nëse LV == 42:
        kthe 3
    nëse LV == 47:
        kthe 4
    nëse LV == 37:
        kthe 5
    nëse LV == 559:
        kthe 6
    kthe 0

funksioni shprehje(n):
    nëse KERR:
        kthe
    nëse n == 6:
        kthe njeshe()
    nëse n == 2:
        nëse eshte_f(2):
            tjetra()
            shprehje(2)
            em(17)
            FUNDI = 0
            kthe
        n = 3
    shprehje(n + 1)
    nëse n < 2:
        përderisa eshte_f(n):
            tjetra()
            em(24 - n)
            p = OUT
            em(0)
            shprehje(n + 1)
            kujtesa[p] = OUT
            FUNDI = 0
        kthe
    v = veprimi(n)
    përderisa v:
        tjetra()
        shprehje(n + 1)
        em2(16, v - 1)
        FUNDI = 0
        v = veprimi(n)

funksioni fund_rreshti():
    nëse L == 0 ose L == 3:
        kthe
    nëse L != 1:
        kthe gk(21)
    tjetra()

funksioni bllok():
    nëse jo shenja(58):
        kthe gk(14)
    r = LR
    tjetra()
    nëse L != 1:
        kthe deklarim()
    tjetra()
    nëse L != 2:
        LR = r
        kthe gk(15)
    tjetra()
    përderisa L dhe L != 3:
        deklarim()
    tjetra()

funksioni kushti():
    em2(1, LR)
    tjetra()
    shprehje(0)
    em(22)
    p = OUT
    em(0)
    bllok()
    nëse eshte_f(5):
        tjetra()
        em(21)
        q = OUT
        em(0)
        kujtesa[p] = OUT
        nëse eshte_f(4):
            kushti()
        përndryshe:
            bllok()
        p = q
    kujtesa[p] = OUT

# Kërcimet që presin adresën janë lidhur njëri me tjetrin
funksioni ploteso(p):
    përderisa p:
        q = kujtesa[p]
        kujtesa[p] = OUT
        p = q

funksioni trupi(krye, dalja, s, hapi):
    a = LST
    b = LSK
    c = CIK
    LST = 0
    LSK = 0
    CIK = 1
    bllok()
    ploteso(LSK)
    nëse hapi != -1:
        ng_f(s)
        nëse hapi < -1:
            em_num(-32765, -32768, 0)
            em2(16, hapi + 3)
        përndryshe:
            ng_f(hapi)
            em2(16, 0)
        ru_f(s)
    em2(21, krye)
    kujtesa[dalja] = OUT
    ploteso(LST)
    LST = a
    LSK = b
    CIK = c

funksioni dalja_ketu():
    em(22)
    em(0)
    kthe OUT - 1

# Sa vlera ka rangu( ... ) para dy pikave, ose 0 kur nuk është numërim i thjeshtë
funksioni rangu_vlera():
    nëse jo eshte_f(22) ose kujtesa[EM + 182]:
        kthe 0
    ruaj_vendin(RU + 13)
    tjetra()
    n = 0
    nëse shenja(40):
        d = 1
        n = 1
        përderisa d dhe L > 1:
            tjetra()
            nëse L == 8:
                nëse LV == 40 ose LV == 91:
                    d = d + 1
                nëse LV == 41 ose LV == 93:
                    d = d - 1
                nëse LV == 44 dhe d == 1:
                    n = n + 1
        tjetra()
        nëse jo shenja(58) ose n > 3:
            n = 0
    kthe_vendin(RU + 13)
    kthe n

funksioni emer_i_ri():
    nëse L != 7:
        kthe gk(20)
    nëse LV < 47:
        kthe gk(23)
    f = LV
    tjetra()
    kthe f

funksioni per_cdo(r):
    v = emer_i_ri()
    nëse jo eshte_f(3):
        kthe gk(24)
    tjetra()
    n = rangu_vlera()
    nëse n:
        tjetra()
        tjetra()
        nëse n == 1:
            em_num(3, 0, 0)
        përndryshe:
            shprehje(0)
            duhet(44)
        em(18)
        s = i_fshehur()
        ru_f(s)
        shprehje(0)
        em(18)
        d = i_fshehur()
        ru_f(d)
        nëse n == 3:
            duhet(44)
            shprehje(0)
        përndryshe:
            em_num(-32765, -32768, 0)
        em(18)
        h = i_fshehur()
        ru_f(h)
        duhet(41)
        t = OUT
        em2(1, r)
        ng_f(s)
        ng_f(d)
        ng_f(h)
        em(20)
        p = dalja_ketu()
        ng_f(s)
        ruaje(v)
        kthe trupi(t, p, s, h)
    shprehje(0)
    em(19)
    s = i_fshehur()
    ru_f(s)
    em_num(3, 0, 0)
    d = i_fshehur()
    ru_f(d)
    t = OUT
    em2(1, r)
    ng_f(d)
    ng_f(s)
    em(12)
    em2(16, 9)
    p = dalja_ketu()
    ng_f(s)
    ng_f(d)
    em(14)
    ruaje(v)
    trupi(t, p, d, -3)

# Shenjat =, +=, -=, *=, /= : kthen veprimin plus një, 99 për = dhe 0 për të tjerat
funksioni caktim(l, v):
    nëse l != 8:
        kthe 0
    nëse v == 61:
        kthe 99
    nëse v == 299:
        kthe 1
    nëse v == 301:
        kthe 2
    nëse v == 298:
        kthe 3
    nëse v == 303:
        kthe 4
    kthe 0

funksioni deklarim():
    r = LR
    nëse L == 2:
        kthe gk(16)
    nëse L == 7 dhe LV < 15:
        f = LV
        nëse f == 4:
            kthe kushti()
        nëse f == 6:
            tjetra()
            shprehje(0)
            nëse jo eshte_f(7):
                kthe gk(24)
            tjetra()
            em(18)
            s = i_fshehur()
            ru_f(s)
            t = OUT
            em2(1, r)
            ng_f(s)
            em_num(-32765, -32768, 0)
            em2(16, 12)
            p = dalja_ketu()
            kthe trupi(t, p, s, -2)
        nëse f == 8:
            tjetra()
            t = OUT
            em2(1, r)
            shprehje(0)
            p = dalja_ketu()
            kthe trupi(t, p, 0, -1)
        nëse f == 9:
            tjetra()
            kthe per_cdo(r)
        nëse f == 10:
            nëse IN ose NEF:
                kthe gk(21)
            tjetra()
            kthe kapercej(0)
        em2(1, r)
        tjetra()
        nëse f == 11:
            nëse NEF == 0:
                kthe gk(27)
            nëse L == 1:
                em(5)
            përndryshe:
                shprehje(0)
            em(26)
            kthe fund_rreshti()
        nëse f == 12 ose f == 13:
            nëse CIK == 0:
                kthe gk(28)
            em(21)
            nëse f == 12:
                em(LST)
                LST = OUT - 1
            përndryshe:
                em(LSK)
                LSK = OUT - 1
            kthe fund_rreshti()
        nëse f == 14:
            kthe fund_rreshti()
        kthe gk(21)
    em2(1, r)
    nëse L == 7:
        f = LV
        shiko()
        c = caktim(ST, SV)
        nëse c:
            nëse f < 47:
                kthe gk(23)
            tjetra()
            tjetra()
            nëse c < 99:
                ngarko(f)
            shprehje(0)
            nëse c < 99:
                em2(16, c - 1)
            ruaje(f)
            kthe fund_rreshti()
        nëse f > 17 dhe (ST == 1 ose ST > 3 dhe ST < 7 ose ST == 7 dhe SV > 17):
            tjetra()
            n = 0
            nëse L != 1:
                shprehje(0)
                n = 1
                përderisa shenja(44):
                    tjetra()
                    shprehje(0)
                    n = n + 1
            thirrje(f, n)
            em(6)
            kthe fund_rreshti()
    ruaj_vendin(RU + 26)
    shprehje(0)
    nëse FUNDI == 1:
        em(6)
        kthe fund_rreshti()
    c = caktim(L, LV)
    nëse FUNDI == 2 dhe c:
        OUT = OUT - 1
        nëse c < 99:
            kthe_vendin(RU + 26)
            shprehje(0)
        tjetra()
        shprehje(0)
        nëse c < 99:
            em2(16, c - 1)
        em(15)
        kthe fund_rreshti()
    gk(26)

# Shënon emrat që marrin vlerë: 1 diku, 2 për të gjithë programin, 4 brenda këtij funksioni
funksioni nje_shenje(fl):
    nëse QM >= 0 dhe caktim(L, LV):
        e = EM + majt(QM, 3) + 3
        nëse fl != 4 ose bdhe(kujtesa[e], 2) == 0:
            kujtesa[e] = bose(kujtesa[e], fl)
    nëse L == 7:
        nëse QM == -2:
            e = EM + majt(LV, 3) + 3
            kujtesa[e] = bose(kujtesa[e], fl)
        QM = LV
        nëse LV == 9:
            QM = -2
    përndryshe:
        QM = -1

# Kapërcen trupin e një funksioni
funksioni kapercej(fl):
    përderisa L > 1 dhe jo (shenja(58) dhe THJ == 0):
        nëse L == 7:
            e = EM + majt(LV, 3) + 3
            kujtesa[e] = bose(kujtesa[e], bdhe(fl, 1))
        tjetra()
    nëse L != 8:
        kthe gk(14)
    QM = -1
    tjetra()
    nëse L != 1:
        përderisa L > 1:
            nje_shenje(fl)
            tjetra()
        kthe tjetra()
    r = LR
    tjetra()
    nëse L != 2:
        LR = r
        kthe gk(15)
    d = 1
    përderisa d dhe L:
        tjetra()
        nëse L == 2:
            d = d + 1
        nëse L == 3:
            d = d - 1
        nje_shenje(fl)
    tjetra()

funksioni rinis(p, r):
    POZ = p
    RR = r
    THJ = 0
    FR = 0
    PRJ = 0
    IN = 0
    L = 3
    kujtesa[INDT] = 0

funksioni gjej_funksionet():
    rinis(0, 1)
    FR = 1
    QM = -1
    tjetra()
    përderisa L:
        nëse eshte_f(10) dhe IN == 0:
            tjetra()
            nëse L != 7 ose LV < 47:
                kthe gk(23)
            nëse NFU > 24:
                kthe gk(25)
            j = EM + 2000 + majt(NFU, 3)
            NFU = NFU + 1
            kujtesa[EM + majt(LV, 3) + 6] = NFU
            kujtesa[j] = POZ
            kujtesa[j + 1] = RR
            tjetra()
            ruaj_vendin(RU)
            n = 0
            përderisa L > 1 dhe jo shenja(41):
                nëse L == 7:
                    n = n + 1
                tjetra()
            kujtesa[j + 2] = n
            kthe_vendin(RU)
            kapercej(1)
        përndryshe:
            nje_shenje(3)
            tjetra()

funksioni perkthe_funksionin(j):
    e = EM
    përsërit NEM herë:
        kujtesa[e + 3] = bdhe(kujtesa[e + 3], 3)
        kujtesa[e + 5] = 0
        e = e + 8
    NEF = 1
    LS = 0
    CIK = 0
    rinis(kujtesa[j], kujtesa[j + 1])
    tjetra()
    duhet(40)
    përderisa L == 7:
        e = EM + majt(LV, 3)
        kujtesa[e + 3] = bose(kujtesa[e + 3], 4)
        vendi_i(emer_i_ri())
        nëse shenja(44):
            tjetra()
    duhet(41)
    ruaj_vendin(RU)
    kapercej(4)
    kthe_vendin(RU)
    kujtesa[j + 3] = OUT
    bllok()
    em2(5, 26)
    kujtesa[j + 4] = LS * 3

# Kthen 0 kur gjithçka shkoi mirë, përndryshe numrin e gabimit
funksioni perkthe(a, n, k):
    BUR = a
    GJB = n
    KERR = 0
    LR = 1
    NEM = 0
    NFU = 0
    NFX = 0
    GS = 0
    NEF = 0
    CIK = 0
    FLAMUJ = 0
    OUT = k + 2
    OUT_F = k + KODI_GJ
    për i në rangu(59):
        t = kujtesa[FJALET + i]
        fjala(t + 1, gjat(t))
    gjej_funksionet()
    rinis(0, 1)
    FR = 1
    tjetra()
    përderisa L:
        deklarim()
    em(0)
    për i në rangu(NFU):
        nëse KERR == 0:
            perkthe_funksionin(EM + 2000 + majt(i, 3))
    fundi_i_kodit = OUT
    f = EM + 1200
    përsërit NFX herë:
        nëse KERR:
            kthe KERR
        a = kujtesa[f + 2]
        nëse kujtesa[f + 1] == 1:
            kujtesa[kujtesa[f]] = vendi_i_tekstit(a, kujtesa[f + 3], fundi_i_kodit)
        nëse kujtesa[f + 1] == 2:
            kujtesa[kujtesa[f]] = kujtesa[a + 3]
        nëse kujtesa[f + 1] == 3:
            kujtesa[kujtesa[f]] = kujtesa[a + 4]
        f = f + 4
    kujtesa[k] = GS
    kujtesa[k + 1] = FLAMUJ
    kthe KERR

# Çdo tekst ruhet vetëm një herë
funksioni vendi_i_tekstit(a, n, nga):
    përderisa nen(nga, OUT):
        m = gjat(nga)
        nëse m == n:
            j = 0
            përderisa j < n dhe kujtesa[a + j] == kujtesa[nga + 1 + j]:
                j = j + 1
            nëse j == n:
                kthe nga
        nëse m == 0:
            m = 1
        nga = nga + m + 1
    p = OUT
    em(bose(8192, n))
    nëse n == 0:
        em(0)
    për j në rangu(n):
        em(kujtesa[a + j])
    kthe p
`;
})(typeof module === 'object' ? module.exports : window);
