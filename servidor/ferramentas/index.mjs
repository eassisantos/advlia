// Registro das ferramentas MCP do adv-dados, por módulo.
import { ferramentasDeFontes } from './fontes.mjs';
import { ferramentasDeCalculo } from './calculos.mjs';

export function montarFerramentas() {
  return [...ferramentasDeFontes(), ...ferramentasDeCalculo()];
}
