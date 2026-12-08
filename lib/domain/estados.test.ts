import { describe, it, expect } from 'vitest';
import { canTransition, siguienteEstado, esEstadoFinal, ESTADO_INICIAL } from './estados';

describe('Reglas de transición de estado', () => {
  it('toda solicitud nace en pendiente', () => {
    expect(ESTADO_INICIAL).toBe('pendiente');
  });

  it('permite transiciones válidas', () => {
    expect(canTransition('pendiente', 'en_proceso')).toBe(true);
    expect(canTransition('en_proceso', 'finalizada')).toBe(true);
  });

  it('rechaza transiciones no permitidas', () => {
    expect(canTransition('pendiente', 'finalizada')).toBe(false); // salto
    expect(canTransition('en_proceso', 'pendiente')).toBe(false); // retroceso
    expect(canTransition('finalizada', 'en_proceso')).toBe(false); // estado terminal
    expect(canTransition('pendiente', 'pendiente')).toBe(false); // mismo estado
  });

  it('finalizada es un estado terminal', () => {
    expect(esEstadoFinal('finalizada')).toBe(true);
    expect(siguienteEstado('finalizada')).toBeNull();
  });

  it('siguienteEstado devuelve la única transición posible', () => {
    expect(siguienteEstado('pendiente')).toBe('en_proceso');
    expect(siguienteEstado('en_proceso')).toBe('finalizada');
  });
});
