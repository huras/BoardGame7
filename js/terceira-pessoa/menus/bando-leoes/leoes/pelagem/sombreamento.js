/** Iluminação compartilhada por pelo curto, juba e detalhes. */
export const GLSL_LUZ_PELO = /* glsl */ `
  uniform vec3 uDirPreench, uCorPreench;

  vec3 ambiente(vec3 n) {
    return mix(uAmbChao, uAmbCeu, n.y * 0.5 + 0.5);
  }

  // Difusa envolvente, brilho aveludado na borda e espalhamento em contraluz.
  vec3 luzPelo(vec3 alb, vec3 n, vec3 v, float sombra, float ao, float borda) {
    float nl = dot(n, uDirSol);
    #ifndef USE_SHADOWMAP
      sombra = smoothstep(-0.1, 0.6, nl) * ao;
    #endif
    float envolve = clamp((nl + 0.35) / 1.35, 0.0, 1.0);
    float preench = clamp((dot(n, uDirPreench) + 0.5) / 1.5, 0.0, 1.0);
    vec3 c = alb * (uCorSol * envolve * sombra + (uCorPreench * preench + ambiente(n)) * ao);
    float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
    float contra = clamp(dot(-v, uDirSol) * 0.5 + 0.5, 0.0, 1.0);
    float lado = clamp(nl * 0.8 + 0.6, 0.0, 1.0);
    c += (alb * 1.6 + 0.04) * uCorSol * fres * lado * (0.4 + contra) * borda * mix(0.25, 1.0, sombra);
    c += alb * uCorPreench * fres * 0.35 * ao;
    return c;
  }

  float kajiya(vec3 t, vec3 h, float e) {
    float th = dot(t, h);
    return smoothstep(-1.0, 0.0, th) * pow(sqrt(max(0.0, 1.0 - th * th)), e);
  }

  // Fios longos: dois lóbulos anisotrópicos e transmissão para a frente.
  vec3 luzFio(vec3 alb, vec3 t, vec3 n, vec3 v, float sombra, float ao, float desvio) {
    float nl = dot(n, uDirSol);
    float tl = dot(t, uDirSol);
    #ifndef USE_SHADOWMAP
      // Sem mapa de sombras, aproxima o autossombreamento da juba.
      sombra = smoothstep(0.0, 0.9, nl) * smoothstep(0.6, 1.0, ao) * 0.8;
    #endif
    float dif = mix(sqrt(max(0.0, 1.0 - tl * tl)), clamp(nl * 0.5 + 0.5, 0.0, 1.0), 0.6);
    float vis = sombra * clamp(nl + 0.7, 0.0, 1.0);
    float preench = clamp((dot(n, uDirPreench) + 0.6) / 1.6, 0.0, 1.0);
    vec3 c = alb * (uCorSol * dif * vis * 0.8 + (uCorPreench * preench * 1.2 + ambiente(n) * 1.2) * ao);
    vec3 h = normalize(uDirSol + v);
    vec3 t1 = normalize(t + n * (0.1 + desvio));
    vec3 t2 = normalize(t + n * (-0.15 + desvio));
    c += uCorSol * (vec3(0.025) * kajiya(t1, h, 60.0) + alb * 0.4 * kajiya(t2, h, 20.0)) * vis;
    vec3 h2 = normalize(uDirPreench + v);
    c += uCorPreench * alb * 0.15 * kajiya(t2, h2, 16.0) * ao;
    float trans = pow(clamp(dot(-v, uDirSol) * 0.5 + 0.5, 0.0, 1.0), 4.0);
    float borda = 1.0 - abs(dot(n, v));
    c += alb * uCorSol * trans * (0.6 + borda * 2.2) * clamp(nl + 0.8, 0.0, 1.0) * mix(0.3, 1.0, sombra) * ao;
    return c;
  }
`;
