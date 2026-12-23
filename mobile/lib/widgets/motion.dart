import 'dart:math';

import 'package:flutter/material.dart';

// Movimento do app. Tudo aqui respeita "reduzir movimento" do sistema e usa só AnimationController
// (sem Timer), para os testes com pumpAndSettle não ficarem com temporizador pendente.

bool _calm(BuildContext context) => MediaQuery.maybeDisableAnimationsOf(context) == true;

/// Cartão que chega de baixo, deitado, e se levanta. [order] atrasa um depois do outro.
class Entrance extends StatefulWidget {
  final int order;
  final Widget child;
  const Entrance({super.key, required this.order, required this.child});
  @override
  State<Entrance> createState() => _EntranceState();
}

class _EntranceState extends State<Entrance> with SingleTickerProviderStateMixin {
  static const _step = 80, _move = 520;
  late final int _delay = min(widget.order, 5) * _step;
  late final _c = AnimationController(vsync: this, duration: Duration(milliseconds: _delay + _move));
  late final _t = CurvedAnimation(parent: _c, curve: Interval(_delay / (_delay + _move), 1, curve: Curves.easeOutQuart));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_c.isDismissed) _calm(context) ? _c.value = 1 : _c.forward();
  }

  @override
  void dispose() {
    _t.dispose();
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _t,
        child: widget.child,
        builder: (_, child) {
          final away = 1 - _t.value;
          return Opacity(
            opacity: _t.value,
            child: Transform(
              alignment: Alignment.topCenter,
              transform: Matrix4.identity()
                ..setEntry(3, 2, .0012)
                ..translateByDouble(0, 48 * away, 0, 1)
                ..rotateX(-.35 * away),
              child: child,
            ),
          );
        },
      );
}

/// Inclina em 3D na direção do dedo e volta ao soltar. Usa Listener, que não disputa o gesto com a
/// rolagem nem com os botões de dentro.
class TiltOnTouch extends StatefulWidget {
  final Widget child;
  const TiltOnTouch({super.key, required this.child});
  @override
  State<TiltOnTouch> createState() => _TiltOnTouchState();
}

class _TiltOnTouchState extends State<TiltOnTouch> {
  Offset _at = Offset.zero; // de -1 a 1 em cada eixo

  void _move(PointerEvent e) {
    final size = context.size;
    if (size == null || _calm(context)) return;
    setState(() => _at = Offset(
          (e.localPosition.dx / size.width * 2 - 1).clamp(-1, 1),
          (e.localPosition.dy / size.height * 2 - 1).clamp(-1, 1),
        ));
  }

  void _release([PointerEvent? _]) => setState(() => _at = Offset.zero);

  @override
  Widget build(BuildContext context) => Listener(
        onPointerDown: _move,
        onPointerMove: _move,
        onPointerUp: _release,
        onPointerCancel: _release,
        child: TweenAnimationBuilder<Offset>(
          tween: Tween(end: _at),
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          child: widget.child,
          builder: (_, v, child) => Transform(
            alignment: Alignment.center,
            transform: Matrix4.identity()
              ..setEntry(3, 2, .0014)
              ..rotateX(v.dy * .09)
              ..rotateY(-v.dx * .11),
            child: child,
          ),
        ),
      );
}

/// Revela o filho da esquerda para a direita, como um traço sendo desenhado.
class DrawIn extends StatelessWidget {
  final Widget child;
  const DrawIn({super.key, required this.child});

  @override
  Widget build(BuildContext context) => _calm(context)
      ? child
      : TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 1),
          duration: const Duration(milliseconds: 1100),
          curve: Curves.easeInOutCubic,
          child: child,
          builder: (_, v, child) => ClipRect(clipper: _Reveal(v), child: child),
        );
}

class _Reveal extends CustomClipper<Rect> {
  final double part;
  const _Reveal(this.part);
  @override
  Rect getClip(Size size) => Rect.fromLTRB(0, -12, (size.width + 12) * part, size.height + 12);
  @override
  bool shouldReclip(_Reveal old) => old.part != part;
}
