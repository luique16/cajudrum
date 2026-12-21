import type { PackedInstrument } from 'cajudrum-core';

export const bateriaInstruments:PackedInstrument[] = [
  {
    id: '0',
    displayOrder: 0,
    displayName: 'Agogô',
    icon: 'images/instrument-icons/agogo.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Agogo_Low.mp3',
        symbol: {
          src:'images/icons/arrow_down.svg',
          string: 'grave'
        }
      },
      {
        id: '2',
        file: 'Agogo_High.mp3',
        symbol: {
          src:'images/icons/arrow_up.svg',
          string: 'agudo'
        }
      }
    ],
    colourGroup: 'yellow'
  },
  {
    id: 'a',
    displayOrder: 1,
    displayName: 'Agogô de 4 bocas',
    icon: 'images/instrument-icons/agogogogo.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: '4_Bell_Agogo_Low_Low.mp3',
        symbol: {
          src:'images/icons/arrow_down_with_line.svg',
          string: 'grave'
        }
      },
      {
        id: '2',
        file: '4_Bell_Agogo_Low.mp3',
        symbol: {
          src:'images/icons/arrow_half_down.svg',
          string: 'agudo'
        }
      },
      {
        id: '3',
        file: '4_Bell_Agogo_High.mp3',
        symbol: {
          src:'images/icons/arrow_half_up.svg',
          string: 'grave'
        }
      },
      {
        id: '4',
        file: '4_Bell_Agogo_High_High.mp3',
        symbol: {
          src:'images/icons/arrow_up_with_line.svg',
          string: 'agudo'
        }
      }
    ],
    colourGroup: 'yellow'
  },
  {
    id: '1',
    displayOrder: 2,
    displayName: 'Chocalho',
    icon: 'images/instrument-icons/chocalho.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Chocalho_Accent.mp3',
        symbol: {
          src:'images/icons/x_big.svg',
          string: 'acento'
        }
      },
      {
        id: '3',
        file: 'Chocalho_Half_Accent.mp3',
        symbol: {
          src:'images/icons/x_medium.svg',
          string: 'meio acento'
        }
      },
      {
        id: '2',
        file: 'Chocalho_Ghost.mp3',
        symbol: {
          src:'images/icons/x_small.svg',
          string: 'nota fantasma'
        }
      }
    ],
    colourGroup: 'yellow'
  },
  {
    id: '2',
    displayOrder: 3,
    displayName: 'Tamborim',
    icon: 'images/instrument-icons/tamborim.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Tamborim_Accent.mp3',
        symbol: {
          src:'images/icons/x_big.svg',
          string: 'acento'
        }
      },
      {
        id: '2',
        file: 'Tamborim_Ghost.mp3',
        symbol: {
          src:'images/icons/x_small.svg',
          string: 'nota fantasma'
        }
      }
    ],
    colourGroup: 'orange'
  },
  {
    id: '3',
    displayOrder: 4,
    displayName: 'Repinique',
    icon: 'images/instrument-icons/rep with stick.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Repanique_Center.mp3',
        symbol: {
          src:'images/icons/x_big.svg',
          string: 'centro'
        }
      },
      {
        id: '2',
        file: 'Repanique_Edge.mp3',
        symbol: {
          src:'images/icons/x_small.svg',
          string: 'borda'
        }
      },
      {
        id: '3',
        file: 'Repanique_Rimshot.mp3',
        symbol: {
          src:'images/icons/sun_rise_rays.svg',
          string: 'batida no aro'
        }
      },
      {
        id: '4',
        file: 'Repanique_Rim.mp3',
        symbol: {
          src:'images/icons/rim.svg',
          string: 'aro'
        }
      },
      {
        id: '5',
        file: 'Repanique_Buzz.mp3',
        symbol: {
          src:'images/icons/triple_slash.svg',
          string: 'rufado'
        }
      },
      {
        id: '6',
        file: 'Repanique_Hand.mp3',
        symbol: {
          src:'images/icons/o_big.svg',
          string: 'mão'
        }
      },
      {
        id: '7',
        file: 'Repanique_Slap.mp3',
        symbol: {
          src:'images/icons/sun_rays.svg',
          string: 'tapa'
        }
      }
    ],
    colourGroup: 'orange'
  },
  {
    id: '4',
    displayOrder: 5,
    displayName: 'Repinique (baquetas flexíveis)',
    icon: 'images/instrument-icons/rep with whippies.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Repanique_Whippy_Accent.mp3',
        symbol: {
          src:'images/icons/x_big.svg',
          string: 'acento'
        }
      },
      {
        id: '2',
        file: 'Repanique_Whippy_Ghost.mp3',
        symbol: {
          src:'images/icons/x_small.svg',
          string: 'nota fantasma'
        }
      }
    ],
    colourGroup: 'orange'
  },
  {
    id: '5',
    displayOrder: 6,
    displayName: 'Caixa',
    icon: 'images/instrument-icons/caixa.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Caixa_Accent.mp3',
        symbol: {
          src:'images/icons/x_big.svg',
          string: 'acento'
        }
      },
      {
        id: '2',
        file: 'Caixa_Ghost.mp3',
        symbol: {
          src:'images/icons/x_small.svg',
          string: 'nota fantasma'
        }
      },
      {
        id: '3',
        file: 'Caixa_Buzz.mp3',
        symbol: {
          src:'images/icons/triple_slash.svg',
          string: 'rufado'
        }
      },
      {
        id: '4',
        file: 'Caixa_Rimshot.mp3',
        symbol: {
          src:'images/icons/sun_rise_rays.svg',
          string: 'batida no aro'
        }
      },
    ],
    colourGroup: 'green'
  },
  {
    id: '6',
    displayOrder: 7,
    displayName: 'Timbau',
    icon: 'images/instrument-icons/timbau.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Timba_Open.mp3',
        symbol: {
          src:'images/icons/o_big.svg',
          string: 'aberto'
        }
      },
      {
        id: '2',
        file: 'Timba_Slap.mp3',
        symbol: {
          src:'images/icons/sun_rays.svg',
          string: 'tapa'
        }
      },
      {
        id: '3',
        file: 'Timba_Bass.mp3',
        symbol: {
          src:'images/icons/o_big_closed.svg',
          string: 'grave'
        }
      }
    ],
    colourGroup: 'blue'
  },
  {
    id: '7',
    displayOrder: 8,
    displayName: 'Surdo de terceira',
    icon: 'images/instrument-icons/high surdo.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'High_Surdo_Accent.mp3',
        muting: 'sameTrack',
        symbol: {
          src:'images/icons/o_big.svg',
          string: 'acento'
        }
      },
      {
        id: '2',
        file: 'High_Surdo_Muted.mp3',
        muting: 'sameTrack',
        symbol: {
          src:'images/icons/o_big_closed.svg',
          string: 'abafado'
        }
      },
      {
        id: '3',
        file: 'High_Surdo_Rimshot.mp3',
        muting: 'sameTrack',
        symbol: {
          src:'images/icons/sun_rise_rays.svg',
          string: 'batida no aro'
        }
      },
      {
        id: '4',
        file: 'High_Surdo_Slap.mp3',
        muting: 'sameTrack',
        symbol: {
          src:'images/icons/sun_rays.svg',
          string: 'tapa'
        }
      }
    ],
    colourGroup: 'purple'
  },
  {
    id: '8',
    displayOrder: 9,
    displayName: 'Surdo de segunda',
    icon: 'images/instrument-icons/mid surdo.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Mid_Surdo_Accent.mp3',
        muting: ['sameTrack', {name:'otherInstrument', id:'9'}],
        symbol: {
          src:'images/icons/o_big.svg',
          string: 'acento'
        }
      },
      {
        id: '2',
        file: 'Mid_Surdo_Muted.mp3',
        muting: 'sameTrack',
        symbol: {
          src:'images/icons/o_big_closed.svg',
          string: 'abafado'
        }
      }
    ],
    colourGroup: 'purple'
  },
  {
    id: '9',
    displayOrder: 10,
    displayName: 'Surdo de primeira',
    icon: 'images/instrument-icons/low surdo.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Low_Surdo_Accent.mp3',
        muting: ['sameTrack', {name:'otherInstrument', id:'8'}],
        symbol: {
          src:'images/icons/o_big.svg',
          string: 'acento'
        }
      },
      {
        id: '2',
        file: 'Low_Surdo_Muted.mp3',
        muting: 'sameTrack',
        symbol: {
          src:'images/icons/o_big_closed.svg',
          string: 'abafado'
        }
      }
    ],
    colourGroup: 'purple'
  },
  {
    id: 'b',
    displayOrder: 11,
    displayName: 'Apito',
    icon: 'images/instrument-icons/apito.svg',
    packedNoteStyles: [
      {
        id: '1',
        file: 'Apito_Curto.mp3',
        symbol: {
          src:'images/icons/sun_rays.svg',
          string: 'curto'
        }
      },
      {
        id: '2',
        file: 'Apito_Longo.mp3',
        symbol: {
          src:'images/icons/sun_rise_rays.svg',
          string: 'longo'
        }
      }
    ],
    colourGroup: 'yellow'
  },
];
