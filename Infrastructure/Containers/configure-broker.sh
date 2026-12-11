#!/bin/sh
set -eu
rabbitmqctl set_policy -p / --apply-to quorum_queues commercemesh-dlx \
    '^commercemesh[.](orders|inventory|payment)[.]v1$' '{"dead-letter-strategy":"at-least-once"}'
