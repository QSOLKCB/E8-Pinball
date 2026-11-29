# The 240 roots

The Geometry Machine represents each root with eight small integers. Its coordinates are twice the conventional coordinates. Squared lengths are therefore four times the conventional squared lengths.

* Choose two of eight coordinate positions. Put a sign-independent +2 or −2 in each and zero in the remaining six. This gives 28 × 4 = 112 vectors.
* Fill eight positions with +1 or −1 and keep the masks with an even number of negative signs. The first seven signs determine the eighth, giving 128 vectors.

The families are disjoint. A member of the first has squared length 4 + 4 = 8. A member of the second has squared length 8 × 1 = 8. Negation preserves both families. For the second, replacing k negative signs with 8 − k negative signs preserves even parity.

The first family is enumerated in ascending index-pair order and then sign order (−2 before +2). The second follows ascending integer masks from 0 to 255, with bit i selecting a negative sign at coordinate i. The tests check dimensions, integer families, uniqueness, equal squared norm, negation closure and deterministic enumeration.

## How the table uses them

The first hit on each unlit dimension earns the next root, as does a completed upper orbit. Starting at the game seed modulo 240, the table visits the enumeration cyclically and stops at 240 unique roots. The bank of eight starts fresh immediately after completion. The total root collection and bank progress carry over between balls in one game.

The numbered targets, symmetry combinations, sequential shots and Gosset jackpot are invented arcade rules. For a symmetry combination, the two target indices sum to seven using zero-based numbering. For a sequence, hit the next number in ascending order, wrapping from eight to one. Both bonuses have a six-second window. The painted lattice feature is original table art. Neither scoring pairs nor painted lines assert E8 root adjacencies.
