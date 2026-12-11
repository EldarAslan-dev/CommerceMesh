using CommerceMesh.Contracts;
using CommerceMesh.Orders.Application;
using Xunit;

namespace CommerceMesh.Tests.UnitTests;

public sealed class CheckoutRulesTests
{
    [Fact]
    public void EquivalentLineGroupsProduceTheSameCanonicalHash()
    {
        var first = Guid.Parse("10000000-0000-0000-0000-000000000001");
        var second = Guid.Parse("10000000-0000-0000-0000-000000000002");
        var split = CheckoutRules.Normalize(new CheckoutRequest(
            [new(second, 2), new(first, 1), new(first, 2)], PaymentScenario.Success));
        var grouped = CheckoutRules.Normalize(new CheckoutRequest(
            [new(first, 3), new(second, 2)], PaymentScenario.Success));

        Assert.NotNull(split);
        Assert.NotNull(grouped);
        Assert.Equal(new[] { new StockItem(first, 3), new StockItem(second, 2) }, split);
        Assert.Equal(CheckoutRules.Hash(grouped, PaymentScenario.Success), CheckoutRules.Hash(split, PaymentScenario.Success));
        Assert.NotEqual(CheckoutRules.Hash(grouped, PaymentScenario.Decline), CheckoutRules.Hash(split, PaymentScenario.Success));
    }

    [Fact]
    public void RejectsQuantityLimitAfterCoalescingAndInvalidLineShapes()
    {
        var product = Guid.NewGuid();
        CheckoutLine?[] excess = [new(product, 60), new(product, 40)];

        Assert.Null(CheckoutRules.Normalize(new CheckoutRequest(excess, PaymentScenario.Success)));
        Assert.Null(CheckoutRules.Normalize(new CheckoutRequest([new CheckoutLine(product, 2), null], PaymentScenario.Success)));
        Assert.Null(CheckoutRules.Normalize(new CheckoutRequest([new CheckoutLine(Guid.Empty, 10)], PaymentScenario.Success)));
        Assert.Null(CheckoutRules.Normalize(new CheckoutRequest([new CheckoutLine(product, 1)], null)));
        Assert.Null(CheckoutRules.Normalize(new CheckoutRequest(
            Enumerable.Repeat(new CheckoutLine(product, 1), 21).ToArray(), PaymentScenario.Success)));
    }

    [Theory]
    [InlineData("checkout:1", true)]
    [InlineData("", false)]
    [InlineData("wrapped key", false)]
    [InlineData("sifariş", false)]
    public void ValidatesIdempotencyKey(string key, bool expected) =>
        Assert.Equal(expected, CheckoutRules.IsIdempotencyKeyValid(key));

    [Fact]
    public void EnforcesIdempotencyKeyLength()
    {
        Assert.True(CheckoutRules.IsIdempotencyKeyValid(new string('x', 100)));
        Assert.False(CheckoutRules.IsIdempotencyKeyValid(new string('x', 101)));
    }
}
