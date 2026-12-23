// Vatra, part 4: its own programs: files, editor, calculator with graphs, monitor, settings and drawing
(function (root) {
root.VATRA_APPS = `
# ==================== Skedarët ====================
funksioni buton(x, y, w, t, c):
    rrumb(x, y, w, 28, c)
    z = -1
    nëse c == C_FU:
        z = C_TE
        kujtesa[G_R] = 7
        korniza(x, y, w, 28, C_VI)
    mes(x + djat(w, 1), y + 19, t, z, FB13)

funksioni pastro_trupin(w, h):
    drejt(0, 32, w, h, C_SF)

funksioni v_skedaret(p, w, h):
    pastro_trupin(w, h)
    d = kujtesa[p + 127]
    për i në rangu(SA):
        y = 84 + (i - d) * 46
        nëse i >= d dhe y < h + 32:
            k = skedari(i)
            nëse i:
                drejt(16, y - 1, w - 32, 1, C_VI)
            ikona(18, y + 7, 32, k + 16)
            shkruaj(62, y + 21, k + 2, C_TE, FB13)
            TG = 0
            vendos_plote(kujtesa[k + 1])
            vendos_t(" shkronja")
            shkruaj_tb(62, y + 36, C_ZB, F12)
            buton(w - 90, y + 8, 74, "Ndrysho", C_FU)
            buton(w - 158, y + 8, 60, "Hap", C_TH)
            nëse bdhe(kujtesa[k], 2):
                buton(w - 222, y + 8, 56, "Fshi", C_FU)
    drejt(0, 32, w, 51, C_SF)
    buton(16, 43, 130, "+ Program i ri", C_TH)
    TG = 0
    vendos_plote(SA)
    vendos_t(" nga 24 vende")
    tb_djathtas(w - 16, 62, C_ZB, F13)
    drejt(0, 82, w, 1, C_VI)

funksioni sh_skedaret(p, x, y, e):
    nëse e == 4:
        kthe rreshqit(p, x, SA * 46 + 52)
    nëse e != 1:
        kthe
    w = kujtesa[p + 14]
    nëse y < 51:
        nëse x > 15 dhe x < 147 dhe y > 10:
            program_i_ri()
        kthe
    i = pjeso(y - 52, 46) + kujtesa[p + 127]
    nëse i >= SA:
        kthe
    nëse x > w - 92:
        hap_vete(2)
        kthe hap_ne_shkrues(i)
    nëse x > w - 160:
        kthe hap(i, 0)
    nëse x > w - 224 dhe bdhe(kujtesa[skedari(i)], 2):
        kthe fshi_skedarin(i)
    hap(i, 0)

# Rrotulla e miut: d rreshta
funksioni rreshqit(p, d, gjithsej):
    n = kujtesa[p + 127] + d
    m = pjeso(gjithsej - kujtesa[p + 15] + 45, 46)
    nëse gjithsej < kujtesa[p + 15]:
        m = 0
    nëse n > m:
        n = m
    nëse n < 0:
        n = 0
    kujtesa[p + 127] = n
    pista(p)

funksioni t_skedaret(p, k):
    nëse k == 19:
        rreshqit(p, -1, SA * 46 + 52)
    nëse k == 20:
        rreshqit(p, 1, SA * 46 + 52)

funksioni rifresko_skedaret():
    TAV = 1
    NDRYSHOI = 1
    kujtesa[proces(1) + 61] = 3

funksioni program_i_ri():
    nëse SA > 23:
        kthe njofto("Disku është plot")
    # Gjej një vend të lirë në disk
    q = 0
    e_zene = 1
    përderisa e_zene:
        e_zene = 0
        për j në rangu(SA):
            nëse djat(kujtesa[skedari(j)], 2) == q:
                e_zene = 1
        q = q + e_zene
    k = skedari(SA)
    kujtesa[k] = majt(q, 2) + 3
    kujtesa[k + 1] = 0
    kopjo("Program i ri", k + 2, 13)
    kopjo(YLLI, k + 16, 16)
    SA = SA + 1
    ruaj_drejtorine()
    rifresko_skedaret()
    hap_vete(2)
    hap_ne_shkrues(SA - 1)

# Skedari i fundit në listë zë vendin e atij që fshihet
funksioni fshi_skedarin(i):
    k = djat(kujtesa[skedari(i)], 2)
    për j në rangu(SA_PROG):
        p = PROG + majt(j, 7)
        nëse kujtesa[p] dhe kujtesa[p + 18] == k:
            mbyll(p)
    SA = SA - 1
    kopjo(skedari(i + 1), skedari(i), majt(SA - i, 5))
    mbush(skedari(SA), 32, 0)
    ruaj_drejtorine()
    rifresko_skedaret()
    nëse EF == i:
        EF = -1
        nëse kujtesa[proces(2)]:
            mbyll(proces(2))
    nëse EF > i:
        EF = EF - 1

# ==================== Shkruesi ====================
EDT = hapesire(2050)
EL = 0
EKU = 0
EY = 0
EX = 0
EF = -1
CR = 0
CK = 0

funksioni hap_ne_shkrues(i):
    nëse EF >= 0 dhe EF != i:
        ruaj_skedarin()
    EF = i
    lexo_skedarin(i, EDT)
    EL = kujtesa[skedari(i) + 1]
    EKU = 0
    EY = 0
    EX = 0
    MESAZHI = 0
    pista(proces(2))

# Rreshti dhe kolona e vendit ku shkruhet
funksioni ku_jam():
    CR = 0
    CK = 0
    për i në rangu(EKU):
        CK = CK + 1
        nëse kujtesa[EDT + i] == 10:
            CR = CR + 1
            CK = 0

# Vendi në tekst për një rresht dhe një kolonë
funksioni shko_te(r, k):
    i = 0
    përderisa r > 0 dhe i < EL:
        nëse kujtesa[EDT + i] == 10:
            r = r - 1
        i = i + 1
    përderisa k > 0 dhe i < EL dhe kujtesa[EDT + i] != 10:
        k = k - 1
        i = i + 1
    EKU = i

# A është kjo një fjalë e gjuhës (1) apo një komandë (2)?
funksioni lloji_i_fjales(a, n):
    për i në rangu(47):
        t = kujtesa[FJALET + i]
        nëse gjat(t) == n:
            j = 0
            përderisa j < n dhe ulet(kujtesa[a + j]) == kujtesa[t + 1 + j]:
                j = j + 1
            nëse j == n:
                kthe 1 + (i > 17)
    kthe 0

# Një rresht i programit me ngjyra. Kthen vendin ku fillon rreshti tjetër
funksioni rresht_me_ngjyra(i, y, k):
    x = 52 - EX * 8
    përderisa i < EL dhe kujtesa[EDT + i] != 10:
        ch = kujtesa[EDT + i]
        j = i + 1
        c = C_TE
        nëse ch == 35:
            c = C_ZB
            përderisa j < EL dhe kujtesa[EDT + j] != 10:
                j = j + 1
        përndryshe:
            nëse ch == 34 ose ch == 39:
                c = C_GJELBER
                përderisa j < EL dhe kujtesa[EDT + j] != ch dhe kujtesa[EDT + j] != 10:
                    j = j + 1
                nëse kujtesa[EDT + j] == ch:
                    j = j + 1
            përndryshe:
                nëse shifer(ch):
                    c = C_PORTOKALLI
                    përderisa j < EL dhe (shifer(kujtesa[EDT + j]) ose kujtesa[EDT + j] == 46):
                        j = j + 1
                përndryshe:
                    nëse shkronje(ch):
                        përderisa j < EL dhe (shkronje(kujtesa[EDT + j]) ose shifer(kujtesa[EDT + j])):
                            j = j + 1
                        t = lloji_i_fjales(EDT + i, j - i)
                        nëse t == 1:
                            c = C_KUQE
                        nëse t == 2:
                            c = C_BLU
        nëse k dhe ch != 32:
            # Pjesa majtas skajit nuk vizatohet
            z = 0
            nëse x < 52:
                z = djat(59 - x, 3)
            nëse z < j - i:
                kujtesa[G_FONT] = MONO
                shkruaj_n(x + z * 8, y, EDT + i + z, j - i - z, c)
        x = x + (j - i) * 8
        i = j
    kthe i + 1

funksioni v_shkruesi(p, w, h):
    pastro_trupin(w, h)
    nëse EF < 0:
        kthe
    ku_jam()
    r = pjeso(h - 74, 19)
    nëse CR < EY:
        EY = CR
    nëse CR >= EY + r:
        EY = CR - r + 1
    z = djat(w - 72, 3)
    nëse CK < EX:
        EX = CK
    nëse CK > EX + z:
        EX = CK - z
    drejt(0, 74, 42, h - 42, C_TI)
    i = 0
    n = 0
    përderisa i <= EL dhe n < EY + r:
        nëse n < EY:
            përderisa i < EL dhe kujtesa[EDT + i] != 10:
                i = i + 1
            i = i + 1
        përndryshe:
            y = 95 + (n - EY) * 19
            nëse n == CR:
                hije(44, y - 14, w - 48, 19, C_ZB)
                drejt(51 + (CK - EX) * 8, y - 14, 2, 18, C_TH)
            TG = 0
            vendos_plote(n + 1)
            tb_djathtas(34, y, C_ZB, MONO)
            i = rresht_me_ngjyra(i, y, 1)
        n = n + 1
    drejt(0, 32, w, 41, C_SF)
    buton(10, 39, 62, "Nis", C_TH)
    buton(80, 39, 62, "Ruaj", C_FU)
    shkruaj(156, 58, skedari(EF) + 2, C_TE, FB13)
    drejt(0, 73, w, 1, C_VI)
    c = C_TI
    e = C_ZB
    nëse MESAZHI:
        c = C_KUQE
        e = -1
    drejt(0, h + 6, w, 26, c)
    TG = 0
    vendos_t("Rreshti ")
    vendos_plote(CR + 1)
    nëse MESAZHI:
        vendos_t(": ")
        vendos_t(MESAZHI)
    përndryshe:
        vendos_t(", kolona ")
        vendos_plote(CK + 1)
    shkruaj_tb(12, h + 23, e, F13)
    TG = 0
    vendos_plote(EL)
    vendos_t(" nga 2040 shkronja")
    nëse MESAZHI == 0:
        tb_djathtas(w - 12, h + 23, e, F13)

funksioni ruaj_skedarin():
    nëse EF < 0:
        kthe
    k = skedari(EF)
    kujtesa[k + 1] = EL
    # Te programet e tua, shënimi i parë bëhet titull
    nëse bdhe(kujtesa[k], 2) dhe kujtesa[EDT] == 35:
        i = 1
        përderisa kujtesa[EDT + i] == 32:
            i = i + 1
        n = 0
        përderisa n < 13 dhe i + n < EL dhe kujtesa[EDT + i + n] != 10:
            kujtesa[k + 3 + n] = kujtesa[EDT + i + n]
            n = n + 1
        nëse n:
            kujtesa[k + 2] = 8192 + n
    ruaj_drejtorine()
    q = pjesa_e(EF)
    për j në rangu(8):
        nëse majt(j, 8) < EL:
            disku(q + j, EDT + majt(j, 8), 2)
    rifresko_skedaret()

funksioni sh_shkruesi(p, x, y, e):
    pista(p)
    nëse e == 4:
        n = 3
        nëse x < 0:
            n = -3
        kthe shko_te(CR + n, CK)
    nëse e > 2 ose EF < 0:
        kthe
    nëse y > 41:
        kthe shko_te(EY + pjestim(y - 49, 19), EX + pjestim(x - 48, 8))
    nëse e == 2:
        kthe
    nëse x > 80 dhe x < 143:
        ruaj_skedarin()
        MESAZHI = 0
        kthe njofto("U ruajt")
    nëse x > 9 dhe x < 73:
        ruaj_skedarin()
        MESAZHI = 0
        hap(EF, 1)
        nëse GABUAR_K:
            mbyll(AKTIV)
            ngrije(p)
            MESAZHI = kujtesa[GABIMET + GABUAR_K]
            shko_te(KRR - 1, 0)

funksioni fut(k):
    nëse EL < 2040:
        i = EL
        përderisa i > EKU:
            kujtesa[EDT + i] = kujtesa[EDT + i - 1]
            i = i - 1
        kujtesa[EDT + EKU] = k
        EL = EL + 1
        EKU = EKU + 1

funksioni hiq_nje():
    nëse EKU:
        kopjo(EDT + EKU, EDT + EKU - 1, EL - EKU)
        EKU = EKU - 1
        EL = EL - 1

funksioni t_shkruesi(p, k):
    nëse EF < 0:
        kthe
    pista(p)
    MESAZHI = 0
    ku_jam()
    nëse k > 31 dhe k != 127:
        kthe fut(k)
    nëse k == 13:
        # Rreshti i ri fillon poshtë të vjetrit, dhe pas dy pikave 4 hapësira më djathtas
        i = EKU - CK
        n = 0
        përderisa n < CK dhe kujtesa[EDT + i + n] == 32:
            n = n + 1
        nëse CK dhe kujtesa[EDT + EKU - 1] == 58:
            n = n + 4
        fut(10)
        përsërit n herë:
            fut(32)
        kthe
    nëse k == 9:
        përsërit 4 - bdhe(CK, 3) herë:
            fut(32)
        kthe
    nëse k == 8:
        n = 1
        nëse CK dhe bdhe(CK, 3) == 0:
            n = 4
            për i në rangu(1, 5):
                nëse kujtesa[EDT + EKU - i] != 32:
                    n = 1
        përsërit n herë:
            hiq_nje()
        kthe
    nëse k == 127:
        nëse EKU < EL:
            EKU = EKU + 1
            hiq_nje()
        kthe
    nëse k == 17 dhe EKU:
        EKU = EKU - 1
    nëse k == 18 dhe EKU < EL:
        EKU = EKU + 1
    nëse k == 19:
        nëse CR:
            shko_te(CR - 1, CK)
        përndryshe:
            EKU = 0
    nëse k == 20:
        shko_te(CR + 1, CK)
    nëse k == 1:
        EKU = EKU - CK
    nëse k == 5:
        shko_te(CR, 999)

# ==================== Llogaritësi ====================
# Lexon llogarinë shkronjë pas shkronje. Vlerat e ndërmjetme rrinë në stivën KST
C_A = 0
C_P = 0
C_N = 0
C_G = 0
KST = hapesire(120)
XV = hapesire(3)
ANS = hapesire(3)
CT = hapesire(3)
KA_T = hapesire(48)
KA_N = 0
KA_H = hapesire(384)
KA_S = 0
KA_R = hapesire(2)
KA_M = 0
KA_J = 0

funksioni ck():
    përderisa C_P < C_N dhe kujtesa[C_A + C_P] == 32:
        C_P = C_P + 1
    nëse C_P < C_N:
        kthe kujtesa[C_A + C_P]
    kthe 0

funksioni c_shume(r):
    nëse nen(KST + 100, r):
        kthe gabim(25)
    c_prodhim(r)
    k = ck()
    përderisa C_G == 0 dhe (k == 43 ose k == 45 ose k == 136):
        C_P = C_P + 1
        c_prodhim(r + 3)
        e = djat(kujtesa[r], 4)
        nëse e < djat(kujtesa[r + 3], 4):
            e = djat(kujtesa[r + 3], 4)
        nëse k == 43:
            n_mbledh(r, r + 3, r)
        përndryshe:
            n_zbrit(r, r + 3, r)
        nëse djat(kujtesa[r], 4) < e - 4:
            c_pastro(r, e - 2048)
        k = ck()

# Kur dy numra gati të barabartë zbriten, shifrat e fundit janë vetëm mbetje rrumbullakimi: 100 - 99.9 është 0.1
funksioni c_pastro(r, e):
    p = 8 - sar(e * 77, 8)
    nëse p < 0 ose p > 9:
        kthe
    n_vendos_32(kujtesa[DHJETAT + 18 - p - p], kujtesa[DHJETAT + 19 - p - p], CT)
    n_shumezo(r, CT, r)
    n_rrumbullako(r, r)
    n_pjesto(r, CT, r)

funksioni c_prodhim(r):
    c_njesh(r)
    përderisa C_G == 0:
        k = ck()
        nëse k == 42 ose k == 134:
            C_P = C_P + 1
            c_njesh(r + 3)
            n_shumezo(r, r + 3, r)
        përndryshe:
            nëse k == 47 ose k == 135:
                C_P = C_P + 1
                c_njesh(r + 3)
                n_pjesto(r, r + 3, r)
            përndryshe:
                # 2x, 3(4+1) dhe 2 sin 30 nuk kanë nevojë për shenjën e shumëzimit
                nëse k == 40 ose k == 132 ose k == 133 ose shkronje(k) dhe k < 128:
                    c_fuqi(r + 3)
                    n_shumezo(r, r + 3, r)
                përndryshe:
                    kthe

funksioni c_njesh(r):
    k = ck()
    nëse k == 45 ose k == 136:
        C_P = C_P + 1
        c_njesh(r)
        kthe n_ktheje(r)
    nëse k == 43:
        C_P = C_P + 1
        kthe c_njesh(r)
    c_fuqi(r)

funksioni c_fuqi(r):
    nëse nen(KST + 108, r):
        kthe gabim(25)
    c_atom(r)
    k = ck()
    përderisa C_G == 0 dhe (k == 33 ose k == 37 ose k == 138 ose k == 137):
        C_P = C_P + 1
        nëse k == 33:
            faktorial(r)
        nëse k == 37:
            n_kopjo(N_100, CT)
            n_pjesto(r, CT, r)
        nëse k == 138:
            n_shumezo(r, r, r)
        k = ck()
    nëse k == 94 dhe C_G == 0:
        C_P = C_P + 1
        c_njesh(r + 3)
        n_fuqi(r, r + 3, r)

funksioni faktorial(r):
    n = n_plote(r)
    nëse mbetja ose n < 0 ose n > 300:
        kthe gabim(13)
    n_kopjo(N_NJE, r)
    përderisa n > 1:
        n_nga(n, CT)
        n_shumezo(r, CT, r)
        n = n - 1

funksioni c_atom(r):
    k = ck()
    nëse k == 0:
        kthe gabim(20)
    nëse shifer(k) ose k == 46:
        C_P = C_P + n_lexo(C_A + C_P, C_N - C_P, r)
        nëse kujtesa[C_A + C_P - 1] == 46 ose k == 46 dhe C_P < 1:
            gabim(19)
        kthe
    nëse k == 40:
        C_P = C_P + 1
        c_shume(r)
        k = ck()
        # Një kllapë që mungon në fund nuk prish punë
        nëse k == 41:
            C_P = C_P + 1
        përndryshe:
            nëse k:
                gabim(24)
        kthe
    nëse k == 132:
        C_P = C_P + 1
        c_fuqi(r)
        kthe n_rrenje(r, r)
    nëse k == 133:
        C_P = C_P + 1
        kthe n_kopjo(N_PI, r)
    nëse jo shkronje(k):
        kthe gabim(19)
    # Një emër
    n = 0
    përderisa C_P + n < C_N dhe shkronje(kujtesa[C_A + C_P + n]) dhe kujtesa[C_A + C_P + n] < 132:
        n = n + 1
    për i në rangu(17):
        t = kujtesa[KA_EMRA + i]
        nëse gjat(t) == n:
            j = 0
            përderisa j < n dhe ulet(kujtesa[C_A + C_P + j]) == kujtesa[t + 1 + j]:
                j = j + 1
            nëse j == n:
                C_P = C_P + n
                kthe c_emri(i, r)
    gabim(7)

funksioni c_emri(i, r):
    nëse i == 0:
        kthe n_kopjo(XV, r)
    nëse i == 1:
        kthe n_kopjo(N_E, r)
    nëse i == 2:
        kthe n_kopjo(N_PI, r)
    nëse i == 3:
        kthe n_kopjo(ANS, r)
    nëse ck() == 0:
        kthe gabim(20)
    c_fuqi(r)
    nëse C_G:
        kthe
    nëse i < 7 dhe kujtesa[KA_R + KA_M]:
        n_pjesto(r, N_GRADE, r)
    nëse i == 4:
        kthe n_sin(r, r)
    nëse i == 5:
        kthe n_cos(r, r)
    nëse i == 6:
        n_cos(r, CT)
        n_sin(r, r)
        kthe n_pjesto(r, CT, r)
    nëse i < 10:
        nëse i == 9:
            n_atan(r, r)
        përndryshe:
            n_asin(r, r)
        nëse i == 8:
            n_zbrit(N_90, r, r)
        nëse kujtesa[KA_R + KA_M]:
            n_shumezo(r, N_GRADE, r)
        kthe
    nëse i == 10:
        kthe n_ln(r, r)
    nëse i == 11:
        n_ln(r, r)
        n_pjesto(r, N_LN10, r)
        kthe n_pastro_log(r)
    nëse i == 12:
        n_kopjo(r, CT)
        kthe n_exp(CT, r)
    nëse i == 13:
        kujtesa[r] = bdhe(kujtesa[r], -9)
        kthe
    nëse i == 16:
        kthe n_dysheme(r, r)
    n_rrenje(r, r)

# log(1000) duhet të jetë 3, jo 2.9999999995
funksioni n_pastro_log(r):
    n_shumezo(r, N_MILION, r)
    n_kopjo(r, CT)
    n_rrumbullako(CT, CT)
    n_zbrit(r, CT, r)
    nëse djat(kujtesa[r], 4) < 2040:
        n_zero(r)
    n_mbledh(r, CT, r)
    n_pjesto(r, N_MILION, r)

# Llogarit tekstin te a. Përgjigjja del te KST, dhe funksioni kthen numrin e gabimit
funksioni llogarit(a, n):
    LLOG = 1
    NDAL = 0
    C_A = a
    C_N = n
    C_P = 0
    C_G = 0
    c_shume(KST)
    nëse ck() dhe C_G == 0:
        gabim(19)
    LLOG = 0
    kthe C_G

KA_Y = 0
KA_LY = 0

funksioni v_llogarit(p, w, h):
    pastro_trupin(w, h)
    # Sipër: llogaritje ose grafik, dhe gradë ose radianë
    rrumb(12, 42, 186, 30, C_TI)
    rrumb(12 + KA_M * 93, 42, 93, 30, C_TH)
    c = C_ZB
    e = -1
    nëse KA_M:
        c = -1
        e = C_ZB
    mes(58, 62, "Llogarit", e, FB13)
    mes(151, 62, "Grafik", c, FB13)
    t = "Gradë"
    nëse kujtesa[KA_R + KA_M]:
        t = "Radianë"
    buton(w - 92, 43, 80, t, C_FU)
    nëse KA_M:
        kthe v_grafiku(p, w, h)
    # Pllaka e numrave zë pjesën e poshtme
    KA_LY = pjeso(h * 19, 192)
    nëse KA_LY > 46:
        KA_LY = 46
    KA_Y = h + 32 - KA_LY * 6 - 8
    y = KA_Y - 12
    TG = 0
    nëse KA_N:
        nëse llogarit(KA_T, KA_N) == 0:
            vendos(61)
            vendos(32)
            vendos_numer(KST, 9, 8)
            tb_djathtas(w - 18, y, C_ZB, F13)
        y = y - 22
        f = 113
        nëse gjeresia(KA_T, KA_N, f) > w - 40:
            f = 73
        nëse gjeresia(KA_T, KA_N, f) > w - 40:
            f = 53
        kujtesa[G_FONT] = f
        n = gjeresia(KA_T, KA_N, f)
        shkruaj_n(w - 18 - n, y, KA_T, KA_N, C_TE)
    përndryshe:
        y = y - 16
        shkruaj(w - 34, y, "0", C_ZB, 113)
    drejt(w - 14, y - 22, 2, 28, C_TH)
    # Llogaritë e mëparshme, më e reja poshtë
    y = y - 40
    i = 0
    përderisa y > 90 dhe i < KA_S:
        a = KA_H + majt(i, 6)
        kujtesa[G_FONT] = FB15
        kopjo(a + 48, TB, 16)
        TG = kujtesa[a + 63]
        tb_djathtas(w - 18, y, C_TE, FB15)
        k = gjeresia(TB, TG, FB15)
        n = kujtesa[a + 47]
        z = gjeresia(a, n, F13)
        nëse z + k < w - 60:
            shkruaj_n(w - 30 - k - z, y, a, n, C_ZB)
        y = y - 24
        i = i + 1
    # Tastet
    s = pjeso(w - 18, 6)
    për i në rangu(36):
        x = 12 + mbetje(i, 6) * s
        y = KA_Y + pjeso(i, 6) * KA_LY
        c = C_TI
        e = C_TE
        j = mbetje(i, 6)
        nëse i > 11 dhe j < 3 dhe i != 32:
            c = C_FU
        nëse j == 3 dhe i > 11:
            e = C_TH
        nëse i == 35:
            c = C_TH
            e = -1
        rrumb(x, y, s - 6, KA_LY - 6, c)
        nëse i == KA_J - 1:
            hije(x, y, s - 6, KA_LY - 6, C_TH)
        f = FB13
        nëse i > 11 dhe j < 4 ose i > 32:
            f = 69
        mes(x + djat(s - 6, 1), y + djat(KA_LY + 4, 1), kujtesa[KA_TASTE + i], e, f)

funksioni shto_tekst(t):
    n = gjat(t)
    nëse KA_N + n < 44:
        kopjo(t + 1, KA_T + KA_N, n)
        KA_N = KA_N + n

funksioni sh_llogarit(p, x, y, e):
    nëse KA_M dhe (y > 48 ose e != 1):
        kthe sh_grafiku(p, x, y, e)
    nëse e != 1:
        kthe
    pista(p)
    w = kujtesa[p + 14]
    nëse y < 44:
        nëse x > 11 dhe x < 199:
            KA_M = x > 104
            GR_D = 1
        nëse x > w - 93:
            kujtesa[KA_R + KA_M] = 1 - kujtesa[KA_R + KA_M]
            GR_D = 1
        kthe
    y = y + 32 - KA_Y
    nëse y < 0 ose x < 12:
        kthe
    s = pjeso(w - 18, 6)
    j = pjeso(x - 12, s)
    i = pjeso(y, KA_LY) * 6 + j
    nëse j > 5 ose i > 35:
        kthe
    KA_J = i + 1
    KA_K = kujtesa[ORA]
    nëse i == 16:
        nëse KA_N:
            KA_N = KA_N - 1
        kthe
    nëse i == 17:
        nëse KA_N == 0:
            KA_S = 0
        KA_N = 0
        kthe
    nëse i == 35:
        kthe perfundo()
    # Pas një përgjigjeje, një shenjë vazhdon me të
    nëse KA_N == 0 dhe KA_S dhe (j == 3 dhe i > 11 ose i == 10 ose i == 11 ose i == 34):
        shto_tekst("Ans")
    shto_tekst(kujtesa[KA_TASTE + i])
    nëse i < 10:
        nëse i != 5:
            shto_tekst("(")

KA_K = 0

funksioni perfundo():
    nëse KA_N == 0:
        kthe
    nëse llogarit(KA_T, KA_N):
        kthe njofto(kujtesa[GABIMET + C_G])
    n_kopjo(KST, ANS)
    # Historiku shkon një vend më lart
    i = 5
    përderisa i:
        kopjo(KA_H + majt(i - 1, 6), KA_H + majt(i, 6), 64)
        i = i - 1
    kopjo(KA_T, KA_H, 46)
    kujtesa[KA_H + 47] = KA_N
    TG = 0
    vendos_numer(ANS, 9, 8)
    nëse TG > 15:
        TG = 15
    kopjo(TB, KA_H + 48, TG)
    kujtesa[KA_H + 63] = TG
    nëse KA_S < 6:
        KA_S = KA_S + 1
    KA_N = 0

funksioni t_llogarit(p, k):
    pista(p)
    nëse KA_M:
        kthe t_grafiku(k)
    nëse k == 13 ose k == 61:
        kthe perfundo()
    nëse k == 8:
        nëse KA_N:
            KA_N = KA_N - 1
        kthe
    nëse k == 27 ose k == 127:
        KA_N = 0
        kthe
    nëse k == 19 dhe KA_S:
        # Shigjeta lart sjell llogarinë e fundit
        KA_N = kujtesa[KA_H + 47]
        kthe kopjo(KA_H, KA_T, KA_N)
    nëse k > 31 dhe KA_N < 44:
        nëse KA_N == 0 dhe KA_S dhe (k == 42 ose k == 43 ose k == 47 ose k == 94):
            shto_tekst("Ans")
        nëse k == 42:
            k = 134
        nëse k == 47:
            k = 135
        kujtesa[KA_T + KA_N] = k
        KA_N = KA_N + 1

# ==================== Grafikët ====================
GR_F = hapesire(144)
GR_I = 0
GR_D = 1
GR_X = hapesire(3)
GR_Y = hapesire(3)
GR_H = hapesire(3)
GR_S = hapesire(3)
GR_M = 0
GR_Q = -1
GR_PX = 0
GR_PY = 0
GT1 = hapesire(3)
GT2 = hapesire(3)

funksioni pastro_grafikun():
    n_zero(GR_X)
    n_zero(GR_Y)
    n_nga(1, GR_H)
    GR_M = 0
    GR_D = 1
    shkalla()

funksioni shkalla():
    n_pjesto(GR_H, N_48, GR_S)
    GR_D = 1

# Hapat e rrjetës shkojnë 1, 2, 5, 10, 20, 50 ...
funksioni afro():
    nëse djat(kujtesa[GR_H], 4) < 2030:
        kthe
    nëse GR_M == 2:
        n_pjesto(GR_H, N_2G, GR_H)
        GR_M = 1
    përndryshe:
        n_pjesto(GR_H, N_DY, GR_H)
        GR_M = GR_M - 1
        nëse GR_M < 0:
            GR_M = 2
    shkalla()

funksioni largo():
    nëse djat(kujtesa[GR_H], 4) > 2070:
        kthe
    nëse GR_M == 1:
        n_shumezo(GR_H, N_2G, GR_H)
        GR_M = 2
    përndryshe:
        n_shumezo(GR_H, N_DY, GR_H)
        GR_M = GR_M + 1
        nëse GR_M > 2:
            GR_M = 0
    shkalla()

# Vendi në fletë i vlerës te a, larg mesit m
funksioni ne_flete(a, m, r):
    n_zbrit(a, m, r)
    n_pjesto(r, GR_S, r)
    kthe n_shkalle(r, 3)

funksioni rrjeta(w, h, e):
    n_nga(0 - djat(h, 1), GT1)
    m = GR_Y
    nëse e:
        n_nga(0 - djat(w, 1), GT1)
        m = GR_X
    n_shumezo(GT1, GR_S, GT1)
    n_mbledh(GT1, m, GT1)
    n_pjesto(GT1, GR_H, GT1)
    n_dysheme(GT1, GT1)
    n_shumezo(GT1, GR_H, GT1)
    përsërit 40 herë:
        n_mbledh(GT1, GR_H, GT1)
        # Zeroja duhet të jetë zero, edhe pas shumë mbledhjesh
        nëse djat(kujtesa[GT1], 4) < djat(kujtesa[GR_H], 4) - 12:
            n_zero(GT1)
        q = sar(ne_flete(GT1, m, GT2), 3)
        z = kujtesa[GT1 + 1] == 0
        c = C_VI
        nëse z:
            c = C_ZB
        TG = 0
        vendos_numer(GT1, 6, 7)
        nëse e:
            q = q + djat(w, 1)
            nëse q >= w:
                kthe
            drejt(q, 0, 1, h, c)
            nëse jo z:
                shkruaj_tb(q + 4, h - 6, C_ZB, F12)
        përndryshe:
            q = djat(h, 1) - q
            nëse q < 0:
                kthe
            drejt(0, q, w, 1, c)
            nëse jo z:
                shkruaj_tb(5, q - 4, C_ZB, F12)

# Vlera e funksionit i në pikën x të fletës del te KST
funksioni vlera_ne(i, x, w):
    n_nga(x - djat(w, 1), XV)
    n_shumezo(XV, GR_S, XV)
    n_mbledh(XV, GR_X, XV)
    a = GR_F + i * 48
    kthe llogarit(a + 1, kujtesa[a])

funksioni vizato_grafikun(w, h):
    GR_D = 0
    pamje_e_re(22, w, h, C_FU)
    rrjeta(w, h, 1)
    rrjeta(w, h, 0)
    për i në rangu(3):
        nëse kujtesa[GR_F + i * 48]:
            c = kujtesa[GR_N + i]
            para = 0
            x = 0
            përderisa x < w + 2:
                nëse vlera_ne(i, x, w):
                    para = 0
                përndryshe:
                    q = ne_flete(KST, GR_Y, GT2)
                    nëse q > 15000:
                        q = 15000
                    nëse q < -15000:
                        q = -15000
                    y = majt(djat(h, 1), 3) - q
                    # Një kërcim nga lart poshtë është një vrimë, jo një vijë
                    nëse para:
                        d = djat(y - fy + 32768, 1) - 16384
                        nëse d < 0:
                            d = -d
                        nëse d < majt(h, 2) ose y > 0 dhe y < majt(h, 3) dhe fy > 0 dhe fy < majt(h, 3):
                            kujtesa[G_R] = 20
                            vija8(majt(x - 2, 3), fy, majt(x, 3), y, c)
                    para = 1
                    fy = y
                x = x + 2

funksioni v_grafiku(p, w, h):
    g = h - 48 - 108
    nëse GR_D ose GR_PX != w ose GR_PY != g:
        GR_PX = w
        GR_PY = g
        vizato_grafikun(w, g)
    te(4 + kujtesa[p + 126])
    nga_pamja(22, w, g)
    vere(0, 80, w, g)
    porosi(9)
    # Ku ndodhet miu mbi vijën e zgjedhur
    a = GR_F + GR_I * 48
    nëse GR_Q >= 0 dhe kujtesa[a]:
        nëse vlera_ne(GR_I, GR_Q, w) == 0:
            q = sar(ne_flete(KST, GR_Y, GT2) + 4, 3)
            y = djat(g, 1) - q
            nëse y > 0 dhe y < g:
                rreth_p(GR_Q, 80 + y, 6, -1)
                rreth_p(GR_Q, 80 + y, 4, kujtesa[GR_N + GR_I])
            TG = 0
            vendos_t("x = ")
            vendos_numer(XV, 6, 4)
            vendos_t("    y = ")
            vendos_numer(KST, 7, 5)
            n = gjeresia(TB, TG, FB13) + 24
            kujtesa[G_A] = 235
            rrumb(djat(w - n, 1), 90, n, 28, x17131D)
            shkruaj_tb(djat(w - n, 1) + 12, 109, -1, FB13)
    buton(w - 44, 88, 34, "+", C_FU)
    buton(w - 44, 122, 34, "−", C_FU)
    buton(w - 44, 156, 34, "0", C_FU)
    # Tre funksionet
    drejt(0, 80 + g, w, 1, C_VI)
    për i në rangu(3):
        y = 88 + g + i * 34
        nëse i == GR_I:
            rrumb(8, y - 3, w - 16, 32, C_TI)
        rreth_p(24, y + 13, 6, kujtesa[GR_N + i])
        kujtesa[G_FONT] = FB13
        shkruaj(38, y + 18, kujtesa[GR_E + i], C_ZB, 60)
        a = GR_F + i * 48
        n = gjeresia(a + 1, kujtesa[a], FB15)
        shkruaj_n(82, y + 18, a + 1, kujtesa[a], C_TE)
        nëse i == GR_I:
            drejt(84 + n, y + 4, 2, 18, C_TH)
        nëse kujtesa[a]:
            nëse vlera_ne(i, djat(w, 1), w) != 0 dhe C_G != 3 dhe C_G != 13 dhe C_G != 11:
                TG = 0
                vendos_t(kujtesa[GABIMET + C_G])
                nëse n < 150:
                    tb_djathtas(w - 20, y + 18, C_KUQE, F13)
        përndryshe:
            nëse i == GR_I:
                shkruaj(92, y + 18, "p.sh. sin(x) ose x^2 - 3", C_ZB, F13)

funksioni zhvendos(m, d):
    n_nga(d, GT1)
    n_shumezo(GT1, GR_S, GT1)
    n_mbledh(m, GT1, m)
    GR_D = 1

funksioni sh_grafiku(p, x, y, e):
    w = kujtesa[p + 14]
    g = kujtesa[p + 15] - 48 - 108
    pista(p)
    nëse e == 4:
        nëse x < 0:
            kthe afro()
        kthe largo()
    y = y - 48
    nëse e == 0:
        q = -1
        nëse y >= 0 dhe y < g:
            q = x
        nëse q == GR_Q:
            kujtesa[p + 61] = 0
        GR_Q = q
        kthe
    nëse e == 2:
        nëse GR_K:
            zhvendos(GR_X, GR_LX - x)
            zhvendos(GR_Y, y - GR_LY)
            GR_LX = x
            GR_LY = y
            GR_Q = -1
        kthe
    GR_K = 0
    nëse y < 0:
        kthe
    nëse y >= g:
        i = pjeso(y - g - 4, 34)
        nëse i < 3:
            GR_I = i
        kthe
    nëse x > w - 46 dhe y > 7 dhe y < 108:
        nëse y < 40:
            kthe afro()
        nëse y < 74:
            kthe largo()
        kthe pastro_grafikun()
    GR_K = 1
    GR_LX = x
    GR_LY = y

GR_K = 0
GR_LX = 0
GR_LY = 0

funksioni t_grafiku(k):
    a = GR_F + GR_I * 48
    n = kujtesa[a]
    GR_D = 1
    nëse k == 8:
        nëse n:
            kujtesa[a] = n - 1
        kthe
    nëse k == 127 ose k == 27:
        kujtesa[a] = 0
        kthe
    nëse k == 13 ose k == 20:
        GR_I = mbetje(GR_I + 1, 3)
        kthe
    nëse k == 19:
        GR_I = mbetje(GR_I + 2, 3)
        kthe
    nëse k > 31 dhe n < 44:
        kujtesa[a + 1 + n] = k
        kujtesa[a] = n + 1

# ==================== Monitori ====================
HIST = hapesire(64)
MAT_T = 0
MAT_K = 0
PUNA_P = 0

# Dy herë në sekondë: sa udhëzime të Fillo-s u bënë
funksioni mat_punen(t):
    nëse t - MAT_T < 30:
        kthe
    d = t - MAT_T
    MAT_T = t
    kopjo(HIST + 1, HIST, 59)
    # Numërohen nga 16 udhëzime. 18 mijë udhëzime në çdo pamje janë njëqind për qind
    nëse d > 50:
        d = 50
    m = d * 11
    PUNA_P = perqind(PUNA, m)
    kujtesa[HIST + 59] = PUNA_P
    PUNA = 0
    për i në rangu(SA_PROG):
        p = PROG + majt(i, 7)
        kujtesa[p + 123] = perqind(kujtesa[p + 122], m)
        kujtesa[p + 122] = 0
    nëse kujtesa[proces(4)]:
        pista(proces(4))
    nëse KA_J dhe kujtesa[proces(3)]:
        KA_J = 0
        pista(proces(3))

funksioni perqind(a, m):
    a = pjeso(a, m)
    nëse nen(100, a):
        kthe 100
    kthe a

funksioni shirit(x, y, w, v, c):
    kujtesa[G_R] = 3
    drejt(x, y, w, 6, C_VI)
    nëse v:
        kujtesa[G_R] = 3
        drejt(x, y, pjeso(w * v, 100), 6, c)

# Sa për qind të kujtesës së vet përdor një program
funksioni kujtesa_e(p):
    kthe pjeso(kujtesa[p + 2] - kujtesa[p + 10] + kujtesa[p + 7] - kujtesa[p + 6], 24)

funksioni v_monitori(p, w, h):
    pastro_trupin(w, h)
    shkruaj(18, 58, "Puna e procesorit", C_TE, FB13)
    TG = 0
    vendos_plote(PUNA_P)
    vendos(37)
    tb_djathtas(w - 18, 58, C_TH, FB15)
    rrumb(16, 68, w - 32, 84, C_FU)
    m = w - 48
    fy = 0
    për i në rangu(60):
        x = 24 + pjeso(i * m, 59)
        y = 144 - pjeso(kujtesa[HIST + i] * 68, 100)
        nëse i:
            kujtesa[G_A] = 50
            drejt(fx, y, x - fx, 146 - y, C_TH)
            kujtesa[G_R] = 14
            vije_p(fx, fy, x, y, C_TH)
        fx = x
        fy = y
    shkruaj(18, 176, "Programi", C_ZB, F12)
    a = djat(w, 1)
    shkruaj(a, 176, "Puna", C_ZB, F12)
    shkruaj(a + 74, 176, "Kujtesa", C_ZB, F12)
    y = 184
    për i në rangu(HAPUR):
        q = kujtesa[RADHA + i]
        nëse y + 34 < h + 32:
            drejt(16, y, w - 32, 1, C_VI)
            ikona(18, y + 6, 22, kujtesa[q + 124])
            shkruaj(48, y + 17, kujtesa[q + 17], C_TE, FB13)
            shkruaj(48, y + 30, kujtesa[GJENDJET + kujtesa[q]], C_ZB, F12)
            nëse kujtesa[q + 62] == 0:
                shirit(a, y + 15, 58, kujtesa[q + 123], C_TH)
                shirit(a + 74, y + 15, 58, kujtesa_e(q), C_BLU)
            buton(w - 74, y + 4, 58, "Mbyll", C_FU)
        y = y + 37

funksioni sh_monitori(p, x, y, e):
    nëse e != 1 ose y < 152 ose x < kujtesa[p + 14] - 76:
        kthe
    i = pjeso(y - 152, 37)
    nëse i < HAPUR:
        mbyll(kujtesa[RADHA + i])

funksioni asgje_t(p, k):
    kalo

# ==================== Cilësimet ====================
funksioni v_cilesimet(p, w, h):
    pastro_trupin(w, h)
    shkruaj(18, 60, "Sfondi", C_TE, FB13)
    m = pjeso(w - 36 - 36, 4)
    për i në rangu(4):
        x = 18 + i * (m + 12)
        nëse i == SFONDI:
            kujtesa[G_R] = 9
            drejt(x - 3, 67, m + 6, 66, C_TH)
        pamje_e_re(22, m, 60, 0)
        sfondi(i, m, 60)
        te(4 + kujtesa[p + 126])
        nga_pamja(22, m, 60)
        vere(x, 70, m, 60)
        kujtesa[G_R] = 7
        porosi(9)
        mes(x + djat(m, 1), 148, kujtesa[SFOND_E + i], C_ZB, F12)
    GR_D = 1
    shkruaj(18, 180, "Pamja", C_TE, FB13)
    c = C_TH
    e = C_FU
    nëse TE_E:
        c = C_FU
        e = C_TH
    buton(18, 190, 84, "E çelët", c)
    buton(110, 190, 84, "E errët", e)
    x = djat(w, 1) + 20
    shkruaj(x, 180, "Ngjyra", C_TE, FB13)
    për i në rangu(6):
        nëse i == TH:
            rreth_p(x + 12 + i * 32, 204, 14, C_TE)
            rreth_p(x + 12 + i * 32, 204, 12, C_SF)
        rreth_p(x + 12 + i * 32, 204, 10, kujtesa[THEKSET + i])
    shkruaj(18, 246, "Ekrani", C_TE, FB13)
    për i në rangu(3):
        TG = 0
        vendos_plote(kujtesa[GJERESITE + i])
        vendos_t(" × ")
        vendos_plote(kujtesa[LARTESITE + i])
        c = C_FU
        e = C_TE
        nëse i == MADH:
            c = C_TH
            e = -1
        rrumb(18 + i * 112, 256, 104, 28, c)
        nëse c == C_FU:
            kujtesa[G_R] = 7
            korniza(18 + i * 112, 256, 104, 28, C_VI)
        n = gjeresia(TB, TG, FB13)
        shkruaj_tb(70 + i * 112 - djat(n, 1), 275, e, FB13)
    shkruaj(18, 314, "Rreth Vatrës", C_TE, FB13)
    për i në rangu(3):
        shkruaj(18, 334 + i * 18, kujtesa[RRETH_V + i], C_ZB, F13)

funksioni sh_cilesimet(p, x, y, e):
    nëse e != 1:
        kthe
    y = y + 32
    w = kujtesa[p + 14]
    nëse y > 66 dhe y < 150 dhe x > 17:
        i = pjeso(x - 18, pjeso(w - 72, 4) + 12)
        nëse i < 4:
            SFONDI = i
            te(1)
            sfondi(i, GJE, LAE)
            TAV = 1
    nëse y > 186 dhe y < 220:
        nëse x > 17 dhe x < 195:
            TE_E = x > 105
        i = x - djat(w, 1) - 16
        nëse i >= 0 dhe i < 192:
            TH = pjeso(i, 32)
        tema()
        për i në rangu(HAPUR):
            pista(kujtesa[RADHA + i])
        GR_D = 1
    nëse y > 254 dhe y < 286 dhe x > 17 dhe x < 350:
        MADH = pjeso(x - 18, 112)
        ndrysho_ekranin()
    ruaj_zgjedhjet()
    pista(p)

# ==================== Vizato ====================
VI_N = 2
VI_T = 40
VI_X = 0
VI_Y = 0

funksioni pastro_fleten():
    pamje_e_re(23, 1280, 760, -1)

funksioni v_vizato(p, w, h):
    nga_pamja(23, w - 56, h)
    vere(56, 32, w - 56, h)
    porosi(9)
    drejt(0, 32, 56, h, C_TI)
    drejt(55, 32, 1, h, C_VI)
    për i në rangu(12):
        x = 17 + bdhe(i, 1) * 22
        y = 50 + djat(i, 1) * 24
        nëse i == VI_N:
            rreth_p(x, y, 11, C_TE)
        rreth_p(x, y, 9, kujtesa[NGJYRAT_F + i])
    për i në rangu(3):
        y = 206 + i * 32
        nëse kujtesa[VI_TR + i] == VI_T:
            hije(8, y - 14, 40, 28, C_TE)
        kujtesa[G_X] = 28 * 8
        kujtesa[G_Y] = majt(y, 3)
        kujtesa[G_R] = djat(kujtesa[VI_TR + i], 1)
        kujtesa[G_C] = C_TE
        porosi(5)
    mes(28, 312, "Pastro", C_TE, F12)

funksioni sh_vizato(p, x, y, e):
    nëse e == 0 ose e == 4:
        kthe
    pista(p)
    nëse e == 1 dhe x < 56:
        VI_X = -1
        nëse y < 156 dhe y > 6:
            i = pjeso(y - 6, 24) * 2 + (x > 27)
            nëse i < 12:
                VI_N = i
        nëse y > 158 dhe y < 254:
            VI_T = kujtesa[VI_TR + pjeso(y - 158, 32)]
        nëse y > 262 dhe y < 290:
            pastro_fleten()
        kthe
    x = x - 56
    nëse e == 1:
        VI_X = x
        VI_Y = y
    nëse VI_X < 0:
        kthe
    te(23)
    kujtesa[G_R] = VI_T
    vije_p(VI_X, VI_Y, x, y, kujtesa[NGJYRAT_F + VI_N])
    nëse x < 0:
        x = 0
    VI_X = x
    VI_Y = y
`;
})(typeof module === 'object' ? module.exports : window);
